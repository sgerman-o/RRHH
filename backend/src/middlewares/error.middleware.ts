import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError, sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req: Request, res: Response): void {
  sendError(
    res,
    404,
    `Endpoint no encontrado: ${req.method} ${req.originalUrl}`,
    'ENDPOINT_NOT_FOUND'
  );
}

export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.code, err.details);
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo PDF excede el tamaño máximo permitido.'
        : `Error al recibir archivo: ${err.message}`;
    sendError(res, 400, message, `UPLOAD_${err.code}`);
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    sendError(res, 400, 'El cuerpo JSON enviado tiene formato inválido.', 'INVALID_JSON');
    return;
  }

  const message = err instanceof Error ? err.message : 'Error interno inesperado';
  console.error('[API ERROR]', err);
  sendError(res, 500, message, 'INTERNAL_SERVER_ERROR');
}
