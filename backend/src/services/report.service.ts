import type { EvaluationRepository } from '../repositories/evaluation.repository.js';
import type { EvaluationRecord, ReportFilters, ReportSummary } from '../types/index.js';
import { AppError } from '../utils/apiResponse.js';

export class ReportService {
  constructor(private readonly evaluationRepo: EvaluationRepository) {}

  getSummary(filters: ReportFilters): ReportSummary {
    return this.evaluationRepo.getSummary(filters);
  }

  listEvaluations(filters: ReportFilters): EvaluationRecord[] {
    return this.evaluationRepo.list(filters);
  }

  getEvaluationById(id: number): EvaluationRecord {
    const record = this.evaluationRepo.findById(id);
    if (!record) {
      throw new AppError(404, 'Evaluación no encontrada.', 'EVALUATION_NOT_FOUND');
    }
    return record;
  }

  deleteEvaluation(id: number): void {
    const deleted = this.evaluationRepo.delete(id);
    if (!deleted) {
      throw new AppError(404, 'Evaluación no encontrada.', 'EVALUATION_NOT_FOUND');
    }
  }
}
