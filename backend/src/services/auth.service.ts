import type { UserRepository } from '../repositories/user.repository.js';
import { toPublicUser } from '../repositories/user.repository.js';
import type { PublicUser, Role } from '../types/index.js';
import { AppError } from '../utils/apiResponse.js';
import { hashPassword, signAuthToken, verifyPassword } from '../utils/crypto.js';

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresInSeconds: number
  ) {}

  login(email: string, password: string): { token: string; user: PublicUser } {
    if (!email || !password) {
      throw new AppError(400, 'Debe ingresar correo electrónico y contraseña.', 'VALIDATION_ERROR');
    }

    const user = this.userRepo.findByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new AppError(401, 'Credenciales inválidas.', 'INVALID_CREDENTIALS');
    }

    if (user.is_active !== 1) {
      throw new AppError(403, 'El usuario se encuentra desactivado.', 'USER_INACTIVE');
    }

    const publicUser = toPublicUser(user);
    const token = signAuthToken(
      {
        id: publicUser.id,
        email: publicUser.email,
        role: publicUser.role,
        fullName: publicUser.fullName,
      },
      this.jwtSecret,
      this.jwtExpiresInSeconds
    );

    return { token, user: publicUser };
  }

  getProfile(userId: number): PublicUser {
    const user = this.userRepo.findById(userId);
    if (!user) {
      throw new AppError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
    }
    return toPublicUser(user);
  }

  listUsers(): PublicUser[] {
    return this.userRepo.listAll();
  }

  createUser(input: {
    fullName: string;
    email: string;
    password: string;
    role: Role;
  }): PublicUser {
    const fullName = (input.fullName ?? '').trim();
    const email = (input.email ?? '').trim().toLowerCase();
    const password = input.password ?? '';
    const role = input.role;

    if (fullName.length < 3) {
      throw new AppError(400, 'El nombre completo debe tener al menos 3 caracteres.', 'VALIDATION_ERROR');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, 'El formato del correo electrónico no es válido.', 'VALIDATION_ERROR');
    }
    if (password.length < 6) {
      throw new AppError(400, 'La contraseña debe tener al menos 6 caracteres.', 'VALIDATION_ERROR');
    }
    if (role !== 'ADMIN_RRHH' && role !== 'ASISTENTE_RRHH') {
      throw new AppError(400, 'Rol inválido. Use ADMIN_RRHH o ASISTENTE_RRHH.', 'VALIDATION_ERROR');
    }
    if (this.userRepo.findByEmail(email)) {
      throw new AppError(409, 'Ya existe un usuario registrado con ese correo.', 'DUPLICATE_EMAIL');
    }

    return this.userRepo.create({
      fullName,
      email,
      passwordHash: hashPassword(password),
      role,
    });
  }

  toggleUserStatus(targetUserId: number, currentAdminId: number, isActive: boolean): PublicUser {
    if (targetUserId === currentAdminId && !isActive) {
      throw new AppError(400, 'No puede desactivar su propia cuenta de administrador.', 'SELF_DISABLE');
    }
    const updated = this.userRepo.updateStatus(targetUserId, isActive);
    if (!updated) {
      throw new AppError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
    }
    return updated;
  }
}
