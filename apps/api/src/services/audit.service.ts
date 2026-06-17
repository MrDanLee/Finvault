import type { FastifyBaseLogger } from 'fastify';
import type { Prisma, PrismaClient } from '@prisma/client';

/** Acciones auditables conocidas (lista extensible). */
export const AuditAction = {
  USER_REGISTERED: 'user.registered',
  LOGIN_SUCCESS: 'auth.login.success',
  LOGIN_FAILED: 'auth.login.failed',
  LOGOUT: 'auth.logout',
  PASSWORD_RESET: 'auth.password.reset',
  EMAIL_VERIFIED: 'auth.email.verified',
  TOKEN_REUSE_DETECTED: 'auth.token.reuse_detected',
  OAUTH_LOGIN: 'auth.oauth.login',
} as const;

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export interface AuditEntry {
  userId?: string | null;
  action: AuditAction;
  metadata?: Prisma.InputJsonValue;
  ip?: string | undefined;
  userAgent?: string | undefined;
}

/**
 * Registra una entrada de auditoría.
 *
 * Es "best-effort": un fallo al auditar NUNCA debe tumbar la operación de
 * negocio, así que capturamos el error y lo logueamos en vez de propagarlo.
 */
export async function recordAudit(
  prisma: PrismaClient,
  log: FastifyBaseLogger,
  entry: AuditEntry,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        ...(entry.metadata !== undefined ? { metadata: entry.metadata } : {}),
        ip: entry.ip ?? null,
        userAgent: entry.userAgent ?? null,
      },
    });
  } catch (err) {
    log.error({ err, action: entry.action }, 'No se pudo registrar la auditoría');
  }
}
