import type { NextFunction, Request, Response } from 'express';
import type { ProfileService } from '../services/profile.service.js';
import type { CreateProfileInput } from '../types/index.js';
import { AppError, sendCreated, sendSuccess } from '../utils/apiResponse.js';

export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  list = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const onlyActive = req.query.active === 'true' || req.query.active === '1';
      const profiles = this.profileService.list(onlyActive);
      sendSuccess(res, { profiles }, 'Perfiles de cargo obtenidos.');
    } catch (err) {
      next(err);
    }
  };

  getById = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de perfil inválido.', 'VALIDATION_ERROR');
      }
      const profile = this.profileService.getById(id);
      sendSuccess(res, { profile }, 'Perfil encontrado.');
    } catch (err) {
      next(err);
    }
  };

  create = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const payload = req.body as CreateProfileInput;
      const profile = this.profileService.create(payload, req.authUser!.id);
      sendCreated(res, { profile }, 'Perfil de cargo creado y guardado en SQLite.');
    } catch (err) {
      next(err);
    }
  };

  update = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de perfil inválido.', 'VALIDATION_ERROR');
      }
      const payload = req.body as CreateProfileInput;
      const profile = this.profileService.update(id, payload);
      sendSuccess(res, { profile }, 'Perfil de cargo actualizado correctamente.');
    } catch (err) {
      next(err);
    }
  };

  updateStatus = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      const { isActive } = req.body as { isActive?: boolean };
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de perfil inválido.', 'VALIDATION_ERROR');
      }
      if (typeof isActive !== 'boolean') {
        throw new AppError(400, 'El campo isActive debe ser booleano.', 'VALIDATION_ERROR');
      }
      const profile = this.profileService.setActive(id, isActive);
      sendSuccess(
        res,
        { profile },
        isActive ? 'Perfil activado correctamente.' : 'Perfil desactivado correctamente.'
      );
    } catch (err) {
      next(err);
    }
  };

  remove = (req: Request, res: Response, next: NextFunction): void => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'ID de perfil inválido.', 'VALIDATION_ERROR');
      }
      this.profileService.delete(id);
      sendSuccess(res, { deletedId: id }, 'Perfil eliminado correctamente.');
    } catch (err) {
      next(err);
    }
  };
}
