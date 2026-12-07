import { Router } from 'express';
import type { AuthController } from '../controllers/auth.controller.js';

export function createAuthRoutes(
  controller: AuthController,
  authenticate: ReturnType<typeof import('../middlewares/auth.middleware.js').createAuthMiddleware>
): Router {
  const router = Router();
  router.post('/login', controller.login);
  router.get('/me', authenticate, controller.me);
  return router;
}
