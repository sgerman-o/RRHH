import type { NextFunction, Request, Response } from 'express';
import type { UserRepository } from '../repositories/user.repository.js';
import type { Role } from '../types/index.js';
import { AppError } from '../utils/apiResponse.js';
import { verifyAuthToken } from '../utils/crypto.js';

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: Role;
  fullName: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

export function createAuthMiddleware(jwtSecret: string, userRepo: UserRepository) {
  return function authenticate(req: Request, _res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError(401, 'Token de autenticación requerido.', 'UNAUTHORIZED'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifyAuthToken(token, jwtSecret);
    if (!payload) {
      next(new AppError(401, 'Sesión inválida o expirada.', 'INVALID_TOKEN'));
      return;
    }

    const dbUser = userRepo.findById(payload.sub);
    if (!dbUser || dbUser.is_active !== 1) {
      next(new AppError(401, 'El usuario ya no está activo.', 'USER_INACTIVE'));
      return;
    }

    req.authUser = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      fullName: dbUser.full_name,
    };
    next();
  };
}

export function authorizeRoles(...allowedRoles: Role[]) {
  return function requireRole(req: Request, _res: Response, next: NextFunction): void {
    if (!req.authUser) {
      next(new AppError(401, 'No autenticado.', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(
        new AppError(
          403,
          'No tiene permisos suficientes para realizar esta acción.',
          'FORBIDDEN_ROLE'
        )
      );
      return;
    }

    next();
  };
}
