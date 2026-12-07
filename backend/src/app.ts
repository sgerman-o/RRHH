import cors from 'cors';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { initDatabase } from './config/database.js';
import type { AppConfig } from './config/env.js';
import { AuthController } from './controllers/auth.controller.js';
import { EvaluationController } from './controllers/evaluation.controller.js';
import { ProfileController } from './controllers/profile.controller.js';
import { ReportController } from './controllers/report.controller.js';
import { createAuthMiddleware } from './middlewares/auth.middleware.js';
import { globalErrorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { createPdfUploadMiddleware } from './middlewares/upload.middleware.js';
import { EvaluationRepository } from './repositories/evaluation.repository.js';
import { ProfileRepository } from './repositories/profile.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import { createEvaluationRoutes } from './routes/evaluation.routes.js';
import { createProfileRoutes } from './routes/profile.routes.js';
import { createReportRoutes } from './routes/report.routes.js';
import { createUserRoutes } from './routes/user.routes.js';
import { AuthService } from './services/auth.service.js';
import { EvaluatorService } from './services/evaluator.service.js';
import { PdfExtractorService } from './services/pdfExtractor.service.js';
import { ProfileService } from './services/profile.service.js';
import { ReportService } from './services/report.service.js';
import { sendSuccess } from './utils/apiResponse.js';

export interface AppInstance {
  app: Express;
  db: DatabaseSync;
}

/**
 * Construye la API Express totalmente desacoplada de la vista.
 * Toda comunicación de entrada/salida (excepto subida binaria multipart PDF)
 * y todas las respuestas son exclusivamente JSON.
 */
export function createApp(config: AppConfig): AppInstance {
  const db = initDatabase(config.dbPath);

  // Repositories
  const userRepo = new UserRepository(db);
  const profileRepo = new ProfileRepository(db);
  const evaluationRepo = new EvaluationRepository(db);

  // Services
  const authService = new AuthService(userRepo, config.jwtSecret, config.jwtExpiresInSeconds);
  const profileService = new ProfileService(profileRepo);
  const pdfExtractor = new PdfExtractorService();
  const evaluatorService = new EvaluatorService(
    profileRepo,
    evaluationRepo,
    pdfExtractor,
    config.uploadDir
  );
  const reportService = new ReportService(evaluationRepo);

  // Controllers
  const authController = new AuthController(authService);
  const profileController = new ProfileController(profileService);
  const evaluationController = new EvaluationController(evaluatorService);
  const reportController = new ReportController(reportService);

  // Middlewares
  const authenticate = createAuthMiddleware(config.jwtSecret, userRepo);
  const uploadPdf = createPdfUploadMiddleware(config.maxPdfBytes);

  const app = express();
  app.disable('x-powered-by');

  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Garantiza Content-Type JSON en respuestas de API
  app.get('/', (_req, res) => {
    sendSuccess(
      res,
      {
        service: 'RRHH CV Evaluator API',
        version: '1.0.0',
        communication: 'JSON-only decoupled REST API',
        endpoints: [
          '/api/health',
          '/api/auth/login',
          '/api/auth/me',
          '/api/users',
          '/api/profiles',
          '/api/evaluations',
          '/api/reports/summary',
          '/api/reports/evaluations',
        ],
      },
      'API de RRHH operativa.'
    );
  });

  app.get('/api/health', (_req, res) => {
    sendSuccess(
      res,
      {
        status: 'healthy',
        nodeVersion: process.version,
        database: 'sqlite (node:sqlite)',
      },
      'Servicio disponible.'
    );
  });

  app.use('/api/auth', createAuthRoutes(authController, authenticate));
  app.use('/api/users', createUserRoutes(authController, authenticate));
  app.use('/api/profiles', createProfileRoutes(profileController, authenticate));
  app.use('/api/evaluations', createEvaluationRoutes(evaluationController, authenticate, uploadPdf));
  app.use('/api/reports', createReportRoutes(reportController, authenticate));

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return { app, db };
}
