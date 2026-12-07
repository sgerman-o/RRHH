import type { NextFunction, Request, Response } from 'express';
import type { ReportService } from '../services/report.service.js';
import type { RecommendationStatus, ReportFilters } from '../types/index.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export class ReportController {
  constructor(private readonly reportService: ReportService) {}

  summary = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const filters = parseReportFilters(req.query);
      const summary = this.reportService.getSummary(filters);
      sendSuccess(res, { summary }, 'Resumen de reportes generado.');
    } catch (err) {
      next(err);
    }
  };

  list = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const filters = parseReportFilters(req.query);
      const evaluations = this.reportService.listEvaluations(filters);
      sendSuccess(res, { evaluations, total: evaluations.length }, 'Evaluaciones listadas.');
    } catch (err) {
      next(err);
    }
  };

  detail = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de evaluación inválido.', 'VALIDATION_ERROR');
      }
      const evaluation = this.reportService.getEvaluationById(id);
      sendSuccess(res, { evaluation }, 'Detalle de evaluación obtenido.');
    } catch (err) {
      next(err);
    }
  };

  remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de evaluación inválido.', 'VALIDATION_ERROR');
      }
      this.reportService.deleteEvaluation(id);
      sendSuccess(res, { deletedId: id }, 'Evaluación eliminada del historial.');
    } catch (err) {
      next(err);
    }
  };
}

function parseReportFilters(query: Request['query']): ReportFilters {
  const filters: ReportFilters = {};

  if (query.profileId) {
    const pid = Number(query.profileId);
    if (Number.isInteger(pid) && pid > 0) {
      filters.profileId = pid;
    }
  }

  if (
    query.recommendationStatus === 'RECOMENDADO' ||
    query.recommendationStatus === 'NO RECOMENDADO'
  ) {
    filters.recommendationStatus = query.recommendationStatus as RecommendationStatus;
  }

  if (typeof query.search === 'string' && query.search.trim()) {
    filters.search = query.search.trim();
  }
  if (typeof query.dateFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)) {
    filters.dateFrom = query.dateFrom;
  }
  if (typeof query.dateTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo)) {
    filters.dateTo = query.dateTo;
  }

  return filters;
}
