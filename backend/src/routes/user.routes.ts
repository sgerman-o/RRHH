import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller.js';
import { authorizeRoles } from '../middlewares/auth.middleware.js';

export function createUserRoutes(
  controller: AuthController,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware.js').createAuthMiddleware>
): Router {
  const router = Router();
  router.use(authenticate, authorizeRoles('ADMIN_RRHH'));
  router.get('/', controller.listUsers);
  router.post('/', controller.createUser);
  router.patch('/:id/status', controller.updateUserStatus);
  return router;
}
