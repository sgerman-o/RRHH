import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createApp } = require('../dist/app.js');

/**
 * Construye un PDF válido mínimo (PDF 1.4) en memoria con el texto indicado.
 */
function buildMinimalPdfBuffer(lines) {
  const escapedLines = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );

  const textOps = escapedLines
    .map((line, index) => (index === 0 ? `(${line}) Tj` : `0 -18 Td (${line}) Tj`))
    .join('\n');

  const streamContent = `BT\n/F1 12 Tf\n50 750 Td\n${textOps}\nET\n`;

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

test('API JSON desacoplada RRHH: auth, roles, perfiles, evaluación PDF y reportes SQLite', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rrhh-api-test-'));
  const dbPath = path.join(tempDir, 'test.sqlite');
  const uploadDir = path.join(tempDir, 'uploads');

  const { app, db } = createApp({
    port: 0,
    corsOrigin: '*',
    jwtSecret: 'test-secret-key',
    jwtExpiresInSeconds: 3600,
    dbPath,
    uploadDir,
    maxPdfBytes: 5 * 1024 * 1024,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  // 1. Health & 404 estrictamente JSON
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  assert.match(healthRes.headers.get('content-type') || '', /application\/json/);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);

  const notFoundRes = await fetch(`${baseUrl}/api/no-existe`);
  assert.equal(notFoundRes.status, 404);
  assert.match(notFoundRes.headers.get('content-type') || '', /application\/json/);
  const notFoundJson = await notFoundRes.json();
  assert.equal(notFoundJson.ok, false);

  // 2. Login Administrador y Asistente
  const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@rrhh.local', password: 'Admin123!' }),
  });
  assert.equal(adminLoginRes.status, 200);
  const adminLogin = await adminLoginRes.json();
  const adminToken = adminLogin.data.token;
  assert.equal(adminLogin.data.user.role, 'ADMIN_RRHH');

  const assistantLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'asistente@rrhh.local', password: 'Asistente123!' }),
  });
  assert.equal(assistantLoginRes.status, 200);
  const assistantLogin = await assistantLoginRes.json();
  const assistantToken = assistantLogin.data.token;
  assert.equal(assistantLogin.data.user.role, 'ASISTENTE_RRHH');

  // 3. RBAC: Asistente NO puede crear perfiles ni listar usuarios
  const forbiddenProfileRes = await fetch(`${baseUrl}/api/profiles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${assistantToken}`,
    },
    body: JSON.stringify({
      title: 'Cargo Prohibido',
      department: 'TI',
      minExperienceYears: 1,
      requiredEducationLevel: 'tecnico',
      passingScore: 70,
      criteria: [{ name: 'SQL', category: 'habilidad_tecnica', keywords: 'sql', weight: 100, isMandatory: true }],
    }),
  });
  assert.equal(forbiddenProfileRes.status, 403);

  const forbiddenUsersRes = await fetch(`${baseUrl}/api/users`, {
    headers: { Authorization: `Bearer ${assistantToken}` },
  });
  assert.equal(forbiddenUsersRes.status, 403);

  // 4. Administrador crea un nuevo perfil en SQLite
  const createProfileRes = await fetch(`${baseUrl}/api/profiles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      title: 'Arquitecto Backend Node',
      department: 'Ingeniería',
      description: 'Perfil creado desde test automatizado',
      minExperienceYears: 3,
      requiredEducationLevel: 'licenciatura',
      passingScore: 75,
      isActive: true,
      criteria: [
        { name: 'Node y Express', category: 'habilidad_tecnica', keywords: 'node, nodejs, express', weight: 40, isMandatory: true },
        { name: 'TypeScript', category: 'habilidad_tecnica', keywords: 'typescript, ts', weight: 35, isMandatory: true },
        { name: 'SQLite y SQL', category: 'habilidad_tecnica', keywords: 'sqlite, sql', weight: 25, isMandatory: false },
      ],
    }),
  });
  assert.equal(createProfileRes.status, 201);
  const createdProfile = (await createProfileRes.json()).data.profile;
  assert.equal(createdProfile.title, 'Arquitecto Backend Node');

  // 5. Asistente evalúa CV PDF RECOMENDADO (multipart/form-data)
  const goodPdf = buildMinimalPdfBuffer([
    'Maria Fernanda Lopez',
    'maria.lopez@correo.com | +58 412 555 1234',
    'Ingenieria en Informatica - Universidad Central',
    '4 anos de experiencia desarrollando APIs en Nodejs, Express y TypeScript.',
    'Base de datos SQLite, SQL y arquitectura desacoplada.',
  ]);

  const goodForm = new FormData();
  goodForm.append('profileId', String(createdProfile.id));
  goodForm.append('notes', 'Excelente perfil tecnico');
  goodForm.append('cvPdf', new Blob([goodPdf], { type: 'application/pdf' }), 'cv-maria.pdf');

  const goodEvalRes = await fetch(`${baseUrl}/api/evaluations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${assistantToken}` },
    body: goodForm,
  });
  const goodEvalBody = await goodEvalRes.json();
  assert.equal(goodEvalRes.status, 201, `Expected 201, got ${goodEvalRes.status}: ${JSON.stringify(goodEvalBody)}`);
  const goodEval = goodEvalBody.data.evaluation;
  assert.equal(goodEval.recommended, true);
  assert.equal(goodEval.recommendationStatus, 'RECOMENDADO');
  assert.equal(goodEval.score, 100);
  assert.equal(goodEval.candidateEmail, 'maria.lopez@correo.com');

  // 6. Asistente evalúa CV PDF NO RECOMENDADO (falta criterio obligatorio TypeScript y poca experiencia)
  const weakPdf = buildMinimalPdfBuffer([
    'Carlos Perez',
    'carlos.perez@correo.com',
    'Bachiller en Ciencias',
    '1 ano de experiencia en soporte basico y hojas de calculo Excel.',
  ]);

  const weakForm = new FormData();
  weakForm.append('profileId', String(createdProfile.id));
  weakForm.append('cvPdf', new Blob([weakPdf], { type: 'application/pdf' }), 'cv-carlos.pdf');

  const weakEvalRes = await fetch(`${baseUrl}/api/evaluations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${assistantToken}` },
    body: weakForm,
  });
  assert.equal(weakEvalRes.status, 201);
  const weakEval = (await weakEvalRes.json()).data.evaluation;
  assert.equal(weakEval.recommended, false);
  assert.equal(weakEval.recommendationStatus, 'NO RECOMENDADO');
  assert.equal(weakEval.score, 0);

  // 7. Archivo no-PDF debe rechazarse con JSON 400
  const badForm = new FormData();
  badForm.append('profileId', String(createdProfile.id));
  badForm.append('cvPdf', new Blob(['texto plano'], { type: 'text/plain' }), 'nota.txt');
  const badFileRes = await fetch(`${baseUrl}/api/evaluations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${assistantToken}` },
    body: badForm,
  });
  assert.equal(badFileRes.status, 400);
  const badFileJson = await badFileRes.json();
  assert.equal(badFileJson.ok, false);

  // 8. Reportes: resumen y listado
  const summaryRes = await fetch(`${baseUrl}/api/reports/summary`, {
    headers: { Authorization: `Bearer ${assistantToken}` },
  });
  assert.equal(summaryRes.status, 200);
  const summary = (await summaryRes.json()).data.summary;
  assert.equal(summary.totalEvaluations, 2);
  assert.equal(summary.recommendedCount, 1);
  assert.equal(summary.notRecommendedCount, 1);
  assert.equal(summary.recommendationRate, 50);

  // 9. Asistente NO puede eliminar evaluación, Admin SÍ puede
  const forbiddenDeleteEval = await fetch(`${baseUrl}/api/reports/evaluations/${weakEval.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${assistantToken}` },
  });
  assert.equal(forbiddenDeleteEval.status, 403);

  const adminDeleteEval = await fetch(`${baseUrl}/api/reports/evaluations/${weakEval.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminDeleteEval.status, 200);
});
