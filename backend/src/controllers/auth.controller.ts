import type { NextFunction, Request, Response } from 'express';
import type { AuthService } from '../services/auth.service.js';
import type { Role } from '../types/index.js';
import { AppError, sendCreated, sendSuccess } from '../utils/apiResponse.js';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const result = this.authService.login(email ?? '', password ?? '');
      sendSuccess(res, result, 'Inicio de sesión exitoso.');
    } catch (err) {
      next(err);
    }
  };

  me = (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.authUser) {
        throw new AppError(401, 'No autenticado.', 'UNAUTHORIZED');
      }
      const user = this.authService.getProfile(req.authUser.id);
      sendSuccess(res, { user }, 'Perfil de sesión obtenido.');
    } catch (err) {
      next(err);
    }
  };

  listUsers = (_req: Request, res: Response, next: NextFunction): void => {
    try {
      const users = this.authService.listUsers();
      sendSuccess(res, { users }, 'Usuarios listados correctamente.');
    } catch (err) {
      next(err);
    }
  };

  createUser = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const { fullName, email, password, role } = req.body as {
        fullName?: string;
        email?: string;
        password?: string;
        role?: Role;
      };
      const user = this.authService.createUser({
        fullName: fullName ?? '',
        email: email ?? '',
        password: password ?? '',
        role: role ?? 'ASISTENTE_RRHH',
      });
      sendCreated(res, { user }, 'Usuario de RRHH creado correctamente.');
    } catch (err) {
      next(err);
    }
  };

  updateUserStatus = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const targetId = Number(req.params.id);
      const { isActive } = req.body as { isActive?: boolean };
      if (!Number.isInteger(targetId) || targetId <= 0) {
        throw new AppError(400, 'ID de usuario inválido.', 'VALIDATION_ERROR');
      }
      if (typeof isActive !== 'boolean') {
        throw new AppError(400, 'El campo isActive debe ser booleano.', 'VALIDATION_ERROR');
      }
      const user = this.authService.toggleUserStatus(targetId, req.authUser!.id, isActive);
      sendSuccess(res, { user }, 'Estado del usuario actualizado.');
    } catch (err) {
      next(err);
    }
  };
}
