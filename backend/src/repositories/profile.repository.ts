import type { DatabaseSync } from 'node:sqlite';
import { runInTransaction } from '../config/database.js';
import type {
  CreateProfileInput,
  CriterionCategory,
  EducationLevel,
  JobProfile,
  ProfileCriterion,
} from '../types/index.js';

interface ProfileRow {
  id: number;
  title: string;
  department: string;
  description: string;
  min_experience_years: number;
  required_education_level: EducationLevel;
  passing_score: number;
  is_active: number;
  created_by: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

interface CriterionRow {
  id: number;
  profile_id: number;
  name: string;
  category: CriterionCategory;
  keywords: string;
  weight: number;
  is_mandatory: number;
}

export class ProfileRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(onlyActive = false): JobProfile[] {
    const sql = `
      SELECT p.*, u.full_name AS created_by_name
      FROM job_profiles p
      LEFT JOIN users u ON u.id = p.created_by
      ${onlyActive ? 'WHERE p.is_active = 1' : ''}
      ORDER BY p.is_active DESC, p.id DESC
    `;
    const rows = this.db.prepare(sql).all() as unknown as ProfileRow[];
    if (rows.length === 0) return [];

    const criteriaRows = this.db
      .prepare(`SELECT * FROM profile_criteria ORDER BY id ASC`)
      .all() as unknown as CriterionRow[];

    const criteriaByProfile = new Map<number, ProfileCriterion[]>();
    for (const c of criteriaRows) {
      const list = criteriaByProfile.get(c.profile_id) ?? [];
      list.push({
        id: c.id,
        profileId: c.profile_id,
        name: c.name,
        category: c.category,
        keywords: c.keywords,
        weight: c.weight,
        isMandatory: c.is_mandatory === 1,
      });
      criteriaByProfile.set(c.profile_id, list);
    }

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      department: r.department,
      description: r.description,
      minExperienceYears: r.min_experience_years,
      requiredEducationLevel: r.required_education_level,
      passingScore: r.passing_score,
      isActive: r.is_active === 1,
      createdBy: r.created_by,
      createdByName: r.created_by_name ?? 'Sistema',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      criteria: criteriaByProfile.get(r.id) ?? [],
    }));
  }

  findById(id: number): JobProfile | undefined {
    const row = this.db
      .prepare(
        `SELECT p.*, u.full_name AS created_by_name
         FROM job_profiles p
         LEFT JOIN users u ON u.id = p.created_by
         WHERE p.id = ? LIMIT 1`
      )
      .get(id) as unknown as ProfileRow | undefined;

    if (!row) return undefined;

    const criteriaRows = this.db
      .prepare(`SELECT * FROM profile_criteria WHERE profile_id = ? ORDER BY id ASC`)
      .all(id) as unknown as CriterionRow[];

    return {
      id: row.id,
      title: row.title,
      department: row.department,
      description: row.description,
      minExperienceYears: row.min_experience_years,
      requiredEducationLevel: row.required_education_level,
      passingScore: row.passing_score,
      isActive: row.is_active === 1,
      createdBy: row.created_by,
      createdByName: row.created_by_name ?? 'Sistema',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      criteria: criteriaRows.map((c) => ({
        id: c.id,
        profileId: c.profile_id,
        name: c.name,
        category: c.category,
        keywords: c.keywords,
        weight: c.weight,
        isMandatory: c.is_mandatory === 1,
      })),
    };
  }

  create(input: CreateProfileInput, createdBy: number): JobProfile {
    const profileId = runInTransaction(dbOrSelf(this.db), () => {
      const insertProfile = this.db.prepare(`
        INSERT INTO job_profiles (
          title, department, description, min_experience_years,
          required_education_level, passing_score, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const res = insertProfile.run(
        input.title.trim(),
        input.department.trim(),
        (input.description ?? '').trim(),
        input.minExperienceYears,
        input.requiredEducationLevel,
        input.passingScore,
        input.isActive === false ? 0 : 1,
        createdBy
      );
      const id = Number(res.lastInsertRowid);

      const insertCriterion = this.db.prepare(`
        INSERT INTO profile_criteria (profile_id, name, category, keywords, weight, is_mandatory)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const criterion of input.criteria) {
        insertCriterion.run(
          id,
          criterion.name.trim(),
          criterion.category,
          criterion.keywords.trim(),
          criterion.weight,
          criterion.isMandatory ? 1 : 0
        );
      }

      return id;
    });

    const created = this.findById(profileId);
    if (!created) throw new Error('Error al recuperar el perfil creado');
    return created;
  }

  update(id: number, input: CreateProfileInput): JobProfile | undefined {
    const existing = this.findById(id);
    if (!existing) return undefined;

    runInTransaction(this.db, () => {
      this.db
        .prepare(
          `UPDATE job_profiles
           SET title = ?, department = ?, description = ?,
               min_experience_years = ?, required_education_level = ?,
               passing_score = ?, is_active = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(
          input.title.trim(),
          input.department.trim(),
          (input.description ?? '').trim(),
          input.minExperienceYears,
          input.requiredEducationLevel,
          input.passingScore,
          input.isActive === false ? 0 : 1,
          id
        );

      this.db.prepare(`DELETE FROM profile_criteria WHERE profile_id = ?`).run(id);

      const insertCriterion = this.db.prepare(`
        INSERT INTO profile_criteria (profile_id, name, category, keywords, weight, is_mandatory)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const criterion of input.criteria) {
        insertCriterion.run(
          id,
          criterion.name.trim(),
          criterion.category,
          criterion.keywords.trim(),
          criterion.weight,
          criterion.isMandatory ? 1 : 0
        );
      }
    });

    return this.findById(id);
  }

  setActive(id: number, isActive: boolean): JobProfile | undefined {
    const existing = this.findById(id);
    if (!existing) return undefined;
    this.db
      .prepare(`UPDATE job_profiles SET is_active = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(isActive ? 1 : 0, id);
    return this.findById(id);
  }

  delete(id: number): boolean {
    const result = this.db.prepare(`DELETE FROM job_profiles WHERE id = ?`).run(id);
    return Number(result.changes) > 0;
  }
}

function dbOrSelf(db: DatabaseSync): DatabaseSync {
  return db;
}
