import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { EvaluationRepository } from '../repositories/evaluation.repository.js';
import type { ProfileRepository } from '../repositories/profile.repository.js';
import type {
  CriterionEvaluationResult,
  EvaluationRecord,
  RecommendationStatus,
} from '../types/index.js';
import { AppError } from '../utils/apiResponse.js';
import {
  extractCandidateInfo,
  extractEducationLevel,
  extractExperienceYears,
  findMatchedKeywords,
  getEducationLabel,
  meetsEducationRequirement,
  normalizeText,
} from '../utils/textNormalizer.js';
import type { PdfExtractorService } from './pdfExtractor.service.js';

export interface EvaluatePdfInput {
  profileId: number;
  evaluatedBy: number;
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  notes?: string;
  fileBuffer: Buffer;
  originalFilename: string;
}

export class EvaluatorService {
  constructor(
    private readonly profileRepo: ProfileRepository,
    private readonly evaluationRepo: EvaluationRepository,
    private readonly pdfExtractor: PdfExtractorService,
    private readonly uploadDir: string
  ) {
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  async evaluateCandidatePdf(input: EvaluatePdfInput): Promise<EvaluationRecord> {
    if (!Number.isInteger(input.profileId) || input.profileId <= 0) {
      throw new AppError(400, 'Debe seleccionar un perfil de cargo válido.', 'VALIDATION_ERROR');
    }

    const profile = this.profileRepo.findById(input.profileId);
    if (!profile) {
      throw new AppError(404, 'El perfil de cargo seleccionado no existe.', 'PROFILE_NOT_FOUND');
    }
    if (!profile.isActive) {
      throw new AppError(
        400,
        `El perfil "${profile.title}" está inactivo y no admite nuevas evaluaciones.`,
        'PROFILE_INACTIVE'
      );
    }

    const { text: extractedText } = await this.pdfExtractor.extractText(
      input.fileBuffer,
      input.originalFilename
    );

    const normalizedCv = normalizeText(extractedText);
    const detectedInfo = extractCandidateInfo(extractedText);
    const detectedExperienceYears = extractExperienceYears(extractedText);
    const detectedEducationLevel = extractEducationLevel(extractedText);

    const candidateName =
      (input.candidateName ?? '').trim() ||
      detectedInfo.suggestedName ||
      path.parse(input.originalFilename).name;
    const candidateEmail = (input.candidateEmail ?? '').trim() || detectedInfo.email;
    const candidatePhone = (input.candidatePhone ?? '').trim() || detectedInfo.phone;

    // Evaluar criterios ponderados del perfil
    let totalWeight = 0;
    let earnedWeight = 0;
    const missingMandatory: string[] = [];

    const details: CriterionEvaluationResult[] = profile.criteria.map((criterion) => {
      const { expected, matched } = findMatchedKeywords(normalizedCv, criterion.keywords);
      const isMatched = matched.length > 0;
      const earnedPoints = isMatched ? criterion.weight : 0;

      totalWeight += criterion.weight;
      earnedWeight += earnedPoints;

      if (criterion.isMandatory && !isMatched) {
        missingMandatory.push(criterion.name);
      }

      return {
        criterionName: criterion.name,
        category: criterion.category,
        keywordsExpected: expected,
        matchedKeywords: matched,
        weight: criterion.weight,
        earnedPoints,
        isMandatory: criterion.isMandatory,
        matched: isMatched,
      };
    });

    const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 1000) / 10 : 0;
    const scoreMeetsPassing = score >= profile.passingScore;
    const mandatoryMet = missingMandatory.length === 0;
    const experienceMet =
      profile.minExperienceYears <= 0 || detectedExperienceYears >= profile.minExperienceYears;
    const educationMet = meetsEducationRequirement(
      detectedEducationLevel,
      profile.requiredEducationLevel
    );

    const recommended = scoreMeetsPassing && mandatoryMet && experienceMet && educationMet;
    const recommendationStatus: RecommendationStatus = recommended
      ? 'RECOMENDADO'
      : 'NO RECOMENDADO';

    const reasons: string[] = [];
    reasons.push(
      `Puntaje ponderado obtenido: ${score}% (mínimo requerido del cargo: ${profile.passingScore}%).`
    );

    if (missingMandatory.length > 0) {
      reasons.push(`No cumple criterio(s) obligatorio(s): ${missingMandatory.join(', ')}.`);
    } else if (profile.criteria.some((c) => c.isMandatory)) {
      reasons.push('Cumple con todos los criterios obligatorios del cargo.');
    }

    if (profile.minExperienceYears > 0) {
      reasons.push(
        experienceMet
          ? `Experiencia detectada (${detectedExperienceYears} año(s)) cumple el mínimo requerido (${profile.minExperienceYears} año(s)).`
          : `Experiencia detectada (${detectedExperienceYears} año(s)) es inferior al mínimo requerido (${profile.minExperienceYears} año(s)).`
      );
    }

    if (profile.requiredEducationLevel !== 'ninguno') {
      reasons.push(
        educationMet
          ? `Nivel educativo detectado (${getEducationLabel(detectedEducationLevel)}) cumple el requisito (${getEducationLabel(profile.requiredEducationLevel)}).`
          : `Nivel educativo detectado (${getEducationLabel(detectedEducationLevel)}) no alcanza el nivel requerido (${getEducationLabel(profile.requiredEducationLevel)}).`
      );
    }

    // Guardar copia del PDF en disco con nombre seguro
    const storedName = `${Date.now()}-${crypto.randomUUID()}.pdf`;
    fs.writeFileSync(path.join(this.uploadDir, storedName), input.fileBuffer);

    return this.evaluationRepo.create({
      profileId: profile.id,
      evaluatedBy: input.evaluatedBy,
      candidateName,
      candidateEmail,
      candidatePhone,
      pdfFilename: input.originalFilename,
      pdfStoredName: storedName,
      pdfSizeBytes: input.fileBuffer.length,
      extractedText,
      detectedExperienceYears,
      detectedEducationLevel,
      score,
      passingScoreSnapshot: profile.passingScore,
      recommendationStatus,
      recommended,
      reasons,
      notes: (input.notes ?? '').trim(),
      details,
    });
  }
}
