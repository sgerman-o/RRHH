import { Router } from 'express';
import type { ProfileController } from '../controllers/profile.controller.js';
import { authorizeRoles } from '../middlewares/auth.middleware.js';

export function createProfileRoutes(
  controller: ProfileController,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware.js').createAuthMiddleware>
): Router {
  const router = Router();
  router.use(authenticate);

  // Lectura permitida para Administrador de RRHH y Asistente de RRHH
  router.get('/', controller.list);
  router.get('/:id', controller.getById);

  // Gestión de perfiles y criterios exclusiva del Administrador de RRHH
  router.post('/', authorizeRoles('ADMIN_RRHH'), controller.create);
  router.put('/:id', authorizeRoles('ADMIN_RRHH'), controller.update);
  router.patch('/:id/status', authorizeRoles('ADMIN_RRHH'), controller.updateStatus);
  router.delete('/:id', authorizeRoles('ADMIN_RRHH'), controller.remove);

  return router;
}
