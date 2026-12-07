import path from 'node:path';

export interface AppConfig {
  port: number;
  corsOrigin: string;
  jwtSecret: string;
  jwtExpiresInSeconds: number;
  dbPath: string;
  uploadDir: string;
  maxPdfBytes: number;
}

const backendRoot = path.resolve(__dirname, '..', '..');

export function loadConfig(): AppConfig {
  const maxPdfMb = Number(process.env.MAX_PDF_MB ?? 10);
  return {
    port: Number(process.env.PORT ?? 3001),
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    jwtSecret: process.env.JWT_SECRET ?? 'rrhh-dev-secret-key-2026',
    jwtExpiresInSeconds: Number(process.env.JWT_EXPIRES_SECONDS ?? 60 * 60 * 8), // 8 horas
    dbPath: process.env.DB_PATH
      ? path.resolve(process.env.DB_PATH)
      : path.join(backendRoot, 'data', 'rrhh.sqlite'),
    uploadDir: process.env.UPLOAD_DIR
      ? path.resolve(process.env.UPLOAD_DIR)
      : path.join(backendRoot, 'uploads'),
    maxPdfBytes: (Number.isFinite(maxPdfMb) && maxPdfMb > 0 ? maxPdfMb : 10) * 1024 * 1024,
  };
}
