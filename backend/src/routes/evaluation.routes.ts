import { Router } from 'express';
import type multer from 'multer';
import type { EvaluationController } from '../controllers/evaluation.controller.js';
import { authorizeRoles } from '../middlewares/auth.middleware.js';

export function createEvaluationRoutes(
  controller: EvaluationController,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware.js').createAuthMiddleware>,
  upload: multer.Multer
): Router {
  const router = Router();
  router.use(authenticate, authorizeRoles('ADMIN_RRHH', 'ASISTENTE_RRHH'));

  // Acepta multipart/form-data (cvPdf) o application/json (pdfBase64)
  router.post('/', upload.single('cvPdf'), controller.evaluate);

  return router;
}
