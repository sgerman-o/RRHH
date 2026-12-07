import type { DatabaseSync } from 'node:sqlite';
import type { PublicUser, Role, User } from '../types/index.js';

export function getRoleLabel(role: Role): string {
  return role === 'ADMIN_RRHH' ? 'Administrador de RRHH' : 'Asistente de RRHH';
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    roleLabel: getRoleLabel(user.role),
    isActive: user.is_active === 1,
    createdAt: user.created_at,
  };
}

export class UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByEmail(email: string): User | undefined {
    const row = this.db
      .prepare(`SELECT * FROM users WHERE lower(email) = lower(?) LIMIT 1`)
      .get(email.trim());
    return row as User | undefined;
  }

  findById(id: number): User | undefined {
    const row = this.db.prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`).get(id);
    return row as User | undefined;
  }

  listAll(): PublicUser[] {
    const rows = this.db
      .prepare(`SELECT * FROM users ORDER BY id ASC`)
      .all() as unknown as User[];
    return rows.map(toPublicUser);
  }

  create(input: {
    fullName: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): PublicUser {
    const result = this.db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)`
      )
      .run(input.fullName.trim(), input.email.trim().toLowerCase(), input.passwordHash, input.role);

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('No se pudo recuperar el usuario recién creado');
    }
    return toPublicUser(created);
  }

  updateStatus(id: number, isActive: boolean): PublicUser | undefined {
    this.db
      .prepare(`UPDATE users SET is_active = ? WHERE id = ?`)
      .run(isActive ? 1 : 0, id);
    const updated = this.findById(id);
    return updated ? toPublicUser(updated) : undefined;
  }
}
