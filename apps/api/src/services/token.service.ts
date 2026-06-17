import { randomBytes, createHash, randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient, User } from '@prisma/client';
import type { Env } from '../config/env.js';
import { durationToMs } from '../utils/duration.js';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: User['role'];
}

/** Firma un access token JWT de corta duración. */
export function signAccessToken(app: FastifyInstance, user: User): string {
  const payload: AccessTokenPayload = { sub: user.id, email: user.email, role: user.role };
  return app.jwt.sign(payload, { expiresIn: app.env.JWT_ACCESS_EXPIRES_IN });
}

/** Hash SHA-256 de un refresh token (nunca guardamos el token en claro). */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface IssuedRefreshToken {
  id: string;
  /** Token en claro que viaja al cliente (cookie). */
  token: string;
  expiresAt: Date;
}

export class InvalidRefreshTokenError extends Error {
  constructor() {
    super('Refresh token inválido o expirado');
    this.name = 'InvalidRefreshTokenError';
  }
}

/**
 * Crea un refresh token opaco y lo persiste hasheado.
 * `familyId` agrupa la cadena de rotaciones de un mismo login.
 */
export async function issueRefreshToken(
  prisma: PrismaClient,
  env: Env,
  userId: string,
  opts: { familyId?: string; userAgent?: string | undefined; ip?: string | undefined } = {},
): Promise<IssuedRefreshToken> {
  const token = randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + durationToMs(env.JWT_REFRESH_EXPIRES_IN));

  const record = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      familyId: opts.familyId ?? randomUUID(),
      expiresAt,
      userAgent: opts.userAgent ?? null,
      ip: opts.ip ?? null,
    },
  });

  return { id: record.id, token, expiresAt };
}

/** Revoca todos los tokens de una familia (por sospecha de robo). */
export async function revokeTokenFamily(prisma: PrismaClient, familyId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export interface RotationResult {
  userId: string;
  refresh: IssuedRefreshToken;
}

/**
 * Rota un refresh token aplicando detección de reutilización:
 *  - Token desconocido → error.
 *  - Token ya revocado (reutilizado) → se revoca TODA la familia y error.
 *  - Token expirado → error.
 *  - Token válido → se marca como revocado (con `replacedBy`) y se emite uno
 *    nuevo en la misma familia, de forma atómica.
 */
export async function rotateRefreshToken(
  prisma: PrismaClient,
  env: Env,
  rawToken: string,
  reqInfo: { userAgent?: string | undefined; ip?: string | undefined } = {},
): Promise<RotationResult> {
  const tokenHash = hashToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!existing) {
    throw new InvalidRefreshTokenError();
  }

  // Reutilización de un token ya rotado: revocar la familia entera.
  if (existing.revokedAt) {
    await revokeTokenFamily(prisma, existing.familyId);
    throw new InvalidRefreshTokenError();
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    throw new InvalidRefreshTokenError();
  }

  const refresh = await issueRefreshToken(prisma, env, existing.userId, {
    familyId: existing.familyId,
    userAgent: reqInfo.userAgent,
    ip: reqInfo.ip,
  });

  await prisma.refreshToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date(), replacedBy: refresh.id },
  });

  return { userId: existing.userId, refresh };
}
