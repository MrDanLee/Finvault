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
  /** Token en claro que viaja al cliente (cookie). */
  token: string;
  expiresAt: Date;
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

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      familyId: opts.familyId ?? randomUUID(),
      expiresAt,
      userAgent: opts.userAgent ?? null,
      ip: opts.ip ?? null,
    },
  });

  return { token, expiresAt };
}
