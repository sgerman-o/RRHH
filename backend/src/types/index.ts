export type Role = 'ADMIN_RRHH' | 'ASISTENTE_RRHH';

export type EducationLevel =
  | 'ninguno'
  | 'bachiller'
  | 'tecnico'
  | 'licenciatura'
  | 'maestria'
  | 'doctorado';

export type CriterionCategory =
  | 'habilidad_tecnica'
  | 'idioma'
  | 'educacion'
  | 'experiencia'
  | 'habilidad_blanda'
  | 'certificacion';

export type RecommendationStatus = 'RECOMENDADO' | 'NO RECOMENDADO';

export interface User {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active: number;
  created_at: string;
}

export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  roleLabel: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuthTokenPayload {
  sub: number;
  email: string;
  role: Role;
  fullName: string;
  iat: number;
  exp: number;
}

export interface ProfileCriterion {
  id?: number;
  profileId?: number;
  name: string;
  category: CriterionCategory;
  keywords: string;
  weight: number;
  isMandatory: boolean;
}

export interface JobProfile {
  id: number;
  title: string;
  department: string;
  description: string;
  minExperienceYears: number;
  requiredEducationLevel: EducationLevel;
  passingScore: number;
  isActive: boolean;
  createdBy: number | null;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  criteria: ProfileCriterion[];
}

export interface CreateProfileInput {
  title: string;
  department: string;
  description?: string;
  minExperienceYears: number;
  requiredEducationLevel: EducationLevel;
  passingScore: number;
  isActive?: boolean;
  criteria: ProfileCriterion[];
}

export interface CriterionEvaluationResult {
  criterionName: string;
  category: CriterionCategory;
  keywordsExpected: string[];
  matchedKeywords: string[];
  weight: number;
  earnedPoints: number;
  isMandatory: boolean;
  matched: boolean;
}

export interface EvaluationRecord {
  id: number;
  profileId: number;
  profileTitle: string;
  department: string;
  evaluatedBy: number | null;
  evaluatedByName: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  pdfFilename: string;
  pdfSizeBytes: number;
  extractedTextPreview: string;
  extractedText?: string;
  detectedExperienceYears: number;
  detectedEducationLevel: EducationLevel;
  score: number;
  passingScoreSnapshot: number;
  recommendationStatus: RecommendationStatus;
  recommended: boolean;
  reasons: string[];
  notes: string;
  createdAt: string;
  details?: CriterionEvaluationResult[];
}

export interface ReportFilters {
  profileId?: number;
  recommendationStatus?: RecommendationStatus;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface ProfileBreakdown {
  profileId: number;
  profileTitle: string;
  department: string;
  totalEvaluations: number;
  recommendedCount: number;
  notRecommendedCount: number;
  averageScore: number;
}

export interface ReportSummary {
  totalEvaluations: number;
  recommendedCount: number;
  notRecommendedCount: number;
  recommendationRate: number;
  averageScore: number;
  activeProfilesCount: number;
  byProfile: ProfileBreakdown[];
}

export interface ApiSuccessResponse<T> {
  ok: true;
  message: string;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  ok: false;
  message: string;
  error: {
    code: string;
    details?: unknown;
  };
  timestamp: string;
}
