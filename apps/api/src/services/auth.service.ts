import type { PrismaClient, User } from '@prisma/client';
import type { Env } from '../config/env.js';
import type { RegisterInput } from '../schemas/auth.js';
import { hashPassword } from './password.js';

export class EmailAlreadyInUseError extends Error {
  constructor() {
    super('El email ya está registrado');
    this.name = 'EmailAlreadyInUseError';
  }
}

/**
 * Registra un nuevo usuario con la contraseña hasheada.
 * Lanza `EmailAlreadyInUseError` si el email ya existe.
 */
export async function registerUser(
  prisma: PrismaClient,
  env: Env,
  input: RegisterInput,
): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new EmailAlreadyInUseError();
  }

  const passwordHash = await hashPassword(input.password, env.BCRYPT_ROUNDS);

  return prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      name: input.name ?? null,
    },
  });
}

/** Elimina campos sensibles antes de enviar un usuario al cliente. */
export function toPublicUser(user: User): {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  role: User['role'];
  emailVerified: boolean;
  createdAt: string;
} {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}
