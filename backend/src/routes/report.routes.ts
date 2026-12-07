import { Router } from 'express';
import type { ReportController } from '../controllers/report.controller.js';
import { authorizeRoles } from '../middlewares/auth.middleware.js';

export function createReportRoutes(
  controller: ReportController,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware.js').createAuthMiddleware>
): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/summary', authorizeRoles('ADMIN_RRHH', 'ASISTENTE_RRHH'), controller.summary);
  router.get('/evaluations', authorizeRoles('ADMIN_RRHH', 'ASISTENTE_RRHH'), controller.list);
  router.get('/evaluations/:id', authorizeRoles('ADMIN_RRHH', 'ASISTENTE_RRHH'), controller.detail);
  router.delete('/evaluations/:id', authorizeRoles('ADMIN_RRHH'), controller.remove);

  return router;
}
