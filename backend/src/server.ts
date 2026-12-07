import { createApp } from './app.js';
import { loadConfig } from './config/env.js';

const config = loadConfig();
const { app, db } = createApp(config);

const server = app.listen(config.port, () => {
  console.log(`==================================================`);
  console.log(`  RRHH API REST (JSON-only) corriendo en:`);
  console.log(`  http://localhost:${config.port}`);
  console.log(`  Node.js: ${process.version}`);
  console.log(`  SQLite:  ${config.dbPath}`);
  console.log(`==================================================`);
});

function shutdown(signal: string): void {
  console.log(`\nRecibida señal ${signal}, cerrando servidor y SQLite...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
