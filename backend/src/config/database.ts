import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../utils/crypto.js';

/**
 * Inicializa la conexión SQLite (usando node:sqlite nativo de Node 24),
 * crea las tablas si no existen y siembra datos iniciales idempotentes.
 */
export function initDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath, {
    enableForeignKeyConstraints: true,
    timeout: 5000,
  });

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN_RRHH', 'ASISTENTE_RRHH')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      department TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      min_experience_years INTEGER NOT NULL DEFAULT 0,
      required_education_level TEXT NOT NULL DEFAULT 'ninguno',
      passing_score INTEGER NOT NULL DEFAULT 70,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS profile_criteria (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      keywords TEXT NOT NULL,
      weight INTEGER NOT NULL DEFAULT 10,
      is_mandatory INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (profile_id) REFERENCES job_profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      profile_id INTEGER NOT NULL,
      evaluated_by INTEGER NULL,
      candidate_name TEXT NOT NULL,
      candidate_email TEXT NOT NULL DEFAULT '',
      candidate_phone TEXT NOT NULL DEFAULT '',
      pdf_filename TEXT NOT NULL,
      pdf_stored_name TEXT NOT NULL DEFAULT '',
      pdf_size_bytes INTEGER NOT NULL DEFAULT 0,
      extracted_text TEXT NOT NULL DEFAULT '',
      detected_experience_years INTEGER NOT NULL DEFAULT 0,
      detected_education_level TEXT NOT NULL DEFAULT 'ninguno',
      score REAL NOT NULL DEFAULT 0,
      passing_score_snapshot INTEGER NOT NULL DEFAULT 70,
      recommendation_status TEXT NOT NULL CHECK (recommendation_status IN ('RECOMENDADO', 'NO RECOMENDADO')),
      recommended INTEGER NOT NULL DEFAULT 0,
      reasons_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (profile_id) REFERENCES job_profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS evaluation_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      evaluation_id INTEGER NOT NULL,
      criterion_name TEXT NOT NULL,
      category TEXT NOT NULL,
      keywords_expected TEXT NOT NULL,
      matched_keywords_json TEXT NOT NULL DEFAULT '[]',
      weight INTEGER NOT NULL,
      earned_points REAL NOT NULL,
      is_mandatory INTEGER NOT NULL DEFAULT 0,
      matched INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (evaluation_id) REFERENCES evaluations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_evaluations_profile ON evaluations(profile_id);
    CREATE INDEX IF NOT EXISTS idx_evaluations_status ON evaluations(recommendation_status);
    CREATE INDEX IF NOT EXISTS idx_evaluations_created ON evaluations(created_at);
  `);

  seedInitialData(db);
  return db;
}

/**
 * Ejecuta una función dentro de una transacción SQLite segura.
 */
export function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedInitialData(db: DatabaseSync): void {
  const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const insertUser = db.prepare(
      `INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)`
    );
    insertUser.run(
      'Administrador de RRHH',
      'admin@rrhh.local',
      hashPassword('Admin123!'),
      'ADMIN_RRHH'
    );
    insertUser.run(
      'Asistente de RRHH',
      'asistente@rrhh.local',
      hashPassword('Asistente123!'),
      'ASISTENTE_RRHH'
    );
  }

  const profileCountRow = db.prepare('SELECT COUNT(*) AS count FROM job_profiles').get() as {
    count: number;
  };
  if (profileCountRow.count === 0) {
    const adminRow = db
      .prepare(`SELECT id FROM users WHERE role = 'ADMIN_RRHH' ORDER BY id ASC LIMIT 1`)
      .get() as { id: number } | undefined;
    const adminId = adminRow?.id ?? null;

    const insertProfile = db.prepare(`
      INSERT INTO job_profiles (
        title, department, description, min_experience_years,
        required_education_level, passing_score, is_active, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);

    const insertCriterion = db.prepare(`
      INSERT INTO profile_criteria (profile_id, name, category, keywords, weight, is_mandatory)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    runInTransaction(db, () => {
      // Perfil 1: Desarrollador Full Stack
      const p1 = insertProfile.run(
        'Desarrollador Full Stack (Node.js / TypeScript)',
        'Tecnología',
        'Responsable de diseñar e implementar APIs REST desacopladas, bases de datos SQLite/SQL y vistas modulares.',
        2,
        'licenciatura',
        70,
        adminId
      );
      const p1Id = Number(p1.lastInsertRowid);
      insertCriterion.run(p1Id, 'Node.js y Express', 'habilidad_tecnica', 'node, nodejs, node.js, express', 30, 1);
      insertCriterion.run(p1Id, 'TypeScript y JavaScript', 'habilidad_tecnica', 'typescript, ts, javascript, js', 25, 1);
      insertCriterion.run(p1Id, 'Bases de datos SQL / SQLite', 'habilidad_tecnica', 'sql, sqlite, postgresql, mysql, base de datos', 20, 0);
      insertCriterion.run(p1Id, 'Frontend HTML/CSS/Bootstrap/jQuery', 'habilidad_tecnica', 'html, css, bootstrap, jquery', 15, 0);
      insertCriterion.run(p1Id, 'Control de versiones Git', 'habilidad_tecnica', 'git, github, gitlab', 10, 0);

      // Perfil 2: Analista de Recursos Humanos
      const p2 = insertProfile.run(
        'Analista de Recursos Humanos',
        'Talento Humano',
        'Gestión de reclutamiento, selección por competencias, clima laboral y administración de personal.',
        2,
        'licenciatura',
        70,
        adminId
      );
      const p2Id = Number(p2.lastInsertRowid);
      insertCriterion.run(p2Id, 'Reclutamiento y Selección', 'experiencia', 'reclutamiento, seleccion, talento, entrevistas, curriculum', 35, 1);
      insertCriterion.run(p2Id, 'Legislación Laboral y Nómina', 'habilidad_tecnica', 'nomina, legislacion laboral, contratos, planilla', 25, 0);
      insertCriterion.run(p2Id, 'Evaluación de Desempeño', 'habilidad_tecnica', 'desempeno, competencias, kpi, clima laboral', 20, 0);
      insertCriterion.run(p2Id, 'Comunicación y Trabajo en Equipo', 'habilidad_blanda', 'comunicacion, liderazgo, trabajo en equipo', 20, 0);

      // Perfil 3: Soporte Técnico TI
      const p3 = insertProfile.run(
        'Especialista de Soporte Técnico TI',
        'Infraestructura',
        'Atención a usuarios, mantenimiento preventivo/correctivo de equipos, redes básicas y sistemas.',
        1,
        'tecnico',
        65,
        adminId
      );
      const p3Id = Number(p3.lastInsertRowid);
      insertCriterion.run(p3Id, 'Soporte Hardware y Software', 'habilidad_tecnica', 'soporte tecnico, helpdesk, windows, hardware, mantenimiento', 35, 1);
      insertCriterion.run(p3Id, 'Redes y Conectividad', 'habilidad_tecnica', 'redes, tcp/ip, dns, dhcp, wifi, router', 30, 0);
      insertCriterion.run(p3Id, 'Atención al Cliente', 'habilidad_blanda', 'atencion al cliente, servicio, mesa de ayuda, tickets', 20, 0);
      insertCriterion.run(p3Id, 'Seguridad Básica y Respaldos', 'certificacion', 'backup, respaldo, antivirus, seguridad', 15, 0);
    });
  }
}
