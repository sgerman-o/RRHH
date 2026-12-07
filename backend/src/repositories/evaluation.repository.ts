import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { runInTransaction } from '../config/database.js';
import type {
  CriterionCategory,
  CriterionEvaluationResult,
  EducationLevel,
  EvaluationRecord,
  ProfileBreakdown,
  RecommendationStatus,
  ReportFilters,
  ReportSummary,
} from '../types/index.js';

interface EvaluationRow {
  id: number;
  profile_id: number;
  profile_title: string;
  department: string;
  evaluated_by: number | null;
  evaluated_by_name: string | null;
  candidate_name: string;
  candidate_email: string;
  candidate_phone: string;
  pdf_filename: string;
  pdf_stored_name: string;
  pdf_size_bytes: number;
  extracted_text: string;
  detected_experience_years: number;
  detected_education_level: EducationLevel;
  score: number;
  passing_score_snapshot: number;
  recommendation_status: RecommendationStatus;
  recommended: number;
  reasons_json: string;
  notes: string;
  created_at: string;
}

interface EvaluationDetailRow {
  id: number;
  evaluation_id: number;
  criterion_name: string;
  category: CriterionCategory;
  keywords_expected: string;
  matched_keywords_json: string;
  weight: number;
  earned_points: number;
  is_mandatory: number;
  matched: number;
}

export interface CreateEvaluationDbInput {
  profileId: number;
  evaluatedBy: number;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  pdfFilename: string;
  pdfStoredName: string;
  pdfSizeBytes: number;
  extractedText: string;
  detectedExperienceYears: number;
  detectedEducationLevel: EducationLevel;
  score: number;
  passingScoreSnapshot: number;
  recommendationStatus: RecommendationStatus;
  recommended: boolean;
  reasons: string[];
  notes: string;
  details: CriterionEvaluationResult[];
}

export class EvaluationRepository {
  constructor(private readonly db: DatabaseSync) {}

  create(input: CreateEvaluationDbInput): EvaluationRecord {
    const evalId = runInTransaction(this.db, () => {
      const res = this.db
        .prepare(
          `INSERT INTO evaluations (
            profile_id, evaluated_by, candidate_name, candidate_email, candidate_phone,
            pdf_filename, pdf_stored_name, pdf_size_bytes, extracted_text,
            detected_experience_years, detected_education_level, score,
            passing_score_snapshot, recommendation_status, recommended, reasons_json, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          input.profileId,
          input.evaluatedBy,
          input.candidateName,
          input.candidateEmail,
          input.candidatePhone,
          input.pdfFilename,
          input.pdfStoredName,
          input.pdfSizeBytes,
          input.extractedText,
          input.detectedExperienceYears,
          input.detectedEducationLevel,
          input.score,
          input.passingScoreSnapshot,
          input.recommendationStatus,
          input.recommended ? 1 : 0,
          JSON.stringify(input.reasons),
          input.notes
        );

      const id = Number(res.lastInsertRowid);

      const insertDetail = this.db.prepare(`
        INSERT INTO evaluation_details (
          evaluation_id, criterion_name, category, keywords_expected,
          matched_keywords_json, weight, earned_points, is_mandatory, matched
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const d of input.details) {
        insertDetail.run(
          id,
          d.criterionName,
          d.category,
          d.keywordsExpected.join(', '),
          JSON.stringify(d.matchedKeywords),
          d.weight,
          d.earnedPoints,
          d.isMandatory ? 1 : 0,
          d.matched ? 1 : 0
        );
      }

      return id;
    });

    const created = this.findById(evalId);
    if (!created) throw new Error('No se pudo recuperar la evaluación creada');
    return created;
  }

  findById(id: number): EvaluationRecord | undefined {
    const row = this.db
      .prepare(
        `SELECT e.*, p.title AS profile_title, p.department AS department,
                u.full_name AS evaluated_by_name
         FROM evaluations e
         JOIN job_profiles p ON p.id = e.profile_id
         LEFT JOIN users u ON u.id = e.evaluated_by
         WHERE e.id = ? LIMIT 1`
      )
      .get(id) as unknown as EvaluationRow | undefined;

    if (!row) return undefined;

    const detailRows = this.db
      .prepare(`SELECT * FROM evaluation_details WHERE evaluation_id = ? ORDER BY id ASC`)
      .all(id) as unknown as EvaluationDetailRow[];

    return {
      ...mapEvaluationRow(row, true),
      details: detailRows.map((d) => ({
        criterionName: d.criterion_name,
        category: d.category,
        keywordsExpected: d.keywords_expected
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        matchedKeywords: safeParseStringArray(d.matched_keywords_json),
        weight: d.weight,
        earnedPoints: d.earned_points,
        isMandatory: d.is_mandatory === 1,
        matched: d.matched === 1,
      })),
    };
  }

  list(filters: ReportFilters = {}): EvaluationRecord[] {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (filters.profileId) {
      conditions.push('e.profile_id = ?');
      params.push(filters.profileId);
    }
    if (filters.recommendationStatus) {
      conditions.push('e.recommendation_status = ?');
      params.push(filters.recommendationStatus);
    }
    if (filters.search) {
      const term = `%${filters.search.trim()}%`;
      conditions.push(
        '(e.candidate_name LIKE ? OR e.candidate_email LIKE ? OR e.pdf_filename LIKE ? OR p.title LIKE ?)'
      );
      params.push(term, term, term, term);
    }
    if (filters.dateFrom) {
      conditions.push('date(e.created_at) >= date(?)');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      conditions.push('date(e.created_at) <= date(?)');
      params.push(filters.dateTo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = this.db
      .prepare(
        `SELECT e.*, p.title AS profile_title, p.department AS department,
                u.full_name AS evaluated_by_name
         FROM evaluations e
         JOIN job_profiles p ON p.id = e.profile_id
         LEFT JOIN users u ON u.id = e.evaluated_by
         ${whereClause}
         ORDER BY e.created_at DESC, e.id DESC`
      )
      .all(...params) as unknown as EvaluationRow[];

    return rows.map((r) => mapEvaluationRow(r, false));
  }

  getSummary(filters: ReportFilters = {}): ReportSummary {
    const conditions: string[] = [];
    const params: SQLInputValue[] = [];

    if (filters.profileId) {
      conditions.push('e.profile_id = ?');
      params.push(filters.profileId);
    }
    if (filters.recommendationStatus) {
      conditions.push('e.recommendation_status = ?');
      params.push(filters.recommendationStatus);
    }
    if (filters.dateFrom) {
      conditions.push('date(e.created_at) >= date(?)');
      params.push(filters.dateFrom);
    }
    if (filters.dateTo) {
      conditions.push('date(e.created_at) <= date(?)');
      params.push(filters.dateTo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const totals = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN e.recommended = 1 THEN 1 ELSE 0 END), 0) AS recommended_count,
           COALESCE(SUM(CASE WHEN e.recommended = 0 THEN 1 ELSE 0 END), 0) AS not_recommended_count,
           COALESCE(ROUND(AVG(e.score), 1), 0) AS avg_score
         FROM evaluations e
         ${whereClause}`
      )
      .get(...params) as {
      total: number;
      recommended_count: number;
      not_recommended_count: number;
      avg_score: number;
    };

    const activeProfilesRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM job_profiles WHERE is_active = 1`)
      .get() as { count: number };

    const byProfileRows = this.db
      .prepare(
        `SELECT
           p.id AS profile_id,
           p.title AS profile_title,
           p.department AS department,
           COUNT(e.id) AS total_evaluations,
           COALESCE(SUM(CASE WHEN e.recommended = 1 THEN 1 ELSE 0 END), 0) AS recommended_count,
           COALESCE(SUM(CASE WHEN e.recommended = 0 THEN 1 ELSE 0 END), 0) AS not_recommended_count,
           COALESCE(ROUND(AVG(e.score), 1), 0) AS average_score
         FROM job_profiles p
         LEFT JOIN evaluations e ON e.profile_id = p.id
         GROUP BY p.id
         ORDER BY total_evaluations DESC, p.id ASC`
      )
      .all() as Array<{
      profile_id: number;
      profile_title: string;
      department: string;
      total_evaluations: number;
      recommended_count: number;
      not_recommended_count: number;
      average_score: number;
    }>;

    const byProfile: ProfileBreakdown[] = byProfileRows.map((r) => ({
      profileId: r.profile_id,
      profileTitle: r.profile_title,
      department: r.department,
      totalEvaluations: r.total_evaluations,
      recommendedCount: r.recommended_count,
      notRecommendedCount: r.not_recommended_count,
      averageScore: r.average_score,
    }));

    const recommendationRate =
      totals.total > 0 ? Math.round((totals.recommended_count / totals.total) * 1000) / 10 : 0;

    return {
      totalEvaluations: totals.total,
      recommendedCount: totals.recommended_count,
      notRecommendedCount: totals.not_recommended_count,
      recommendationRate,
      averageScore: totals.avg_score,
      activeProfilesCount: activeProfilesRow.count,
      byProfile,
    };
  }

  delete(id: number): boolean {
    const result = this.db.prepare(`DELETE FROM evaluations WHERE id = ?`).run(id);
    return Number(result.changes) > 0;
  }
}

function mapEvaluationRow(row: EvaluationRow, includeFullText: boolean): EvaluationRecord {
  const preview =
    row.extracted_text.length > 350
      ? `${row.extracted_text.slice(0, 350)}...`
      : row.extracted_text;

  return {
    id: row.id,
    profileId: row.profile_id,
    profileTitle: row.profile_title,
    department: row.department,
    evaluatedBy: row.evaluated_by,
    evaluatedByName: row.evaluated_by_name ?? 'Usuario eliminado',
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    candidatePhone: row.candidate_phone,
    pdfFilename: row.pdf_filename,
    pdfSizeBytes: row.pdf_size_bytes,
    extractedTextPreview: preview,
    ...(includeFullText ? { extractedText: row.extracted_text } : {}),
    detectedExperienceYears: row.detected_experience_years,
    detectedEducationLevel: row.detected_education_level,
    score: row.score,
    passingScoreSnapshot: row.passing_score_snapshot,
    recommendationStatus: row.recommendation_status,
    recommended: row.recommended === 1,
    reasons: safeParseStringArray(row.reasons_json),
    notes: row.notes,
    createdAt: row.created_at,
  };
}

function safeParseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
