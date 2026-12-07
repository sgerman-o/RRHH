import type { Response } from 'express';
import type { ApiErrorResponse, ApiSuccessResponse } from '../types/index.js';

/**
 * Error de aplicación controlado para devolver respuestas JSON consistentes.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Operación exitosa',
  statusCode = 200
): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({
    ok: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
}

export function sendCreated<T>(
  res: Response,
  data: T,
  message = 'Registro creado correctamente'
): Response<ApiSuccessResponse<T>> {
  return sendSuccess(res, data, message, 201);
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code = 'INTERNAL_ERROR',
  details?: unknown
): Response<ApiErrorResponse> {
  return res.status(statusCode).json({
    ok: false,
    message,
    error: {
      code,
      ...(details !== undefined ? { details } : {}),
    },
    timestamp: new Date().toISOString(),
  });
}
