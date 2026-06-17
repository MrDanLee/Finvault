import { randomBytes } from 'node:crypto';
import type { PrismaClient, VerificationTokenType } from '@prisma/client';
import { hashToken } from './token.service.js';

export class InvalidVerificationTokenError extends Error {
  constructor() {
    super('Token inválido, expirado o ya usado');
    this.name = 'InvalidVerificationTokenError';
  }
}

/** TTL por tipo de token (ms). */
const TTL: Record<VerificationTokenType, number> = {
  EMAIL_VERIFICATION: 24 * 60 * 60 * 1000, // 24h
  PASSWORD_RESET: 60 * 60 * 1000, // 1h
};

/**
 * Crea un token de un solo uso (verificación de email o reset de contraseña)
 * y devuelve el valor en claro (solo se guarda su hash).
 */
export async function createVerificationToken(
  prisma: PrismaClient,
  userId: string,
  type: VerificationTokenType,
): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await prisma.verificationToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      type,
      expiresAt: new Date(Date.now() + TTL[type]),
    },
  });
  return token;
}

/**
 * Valida y consume un token de un solo uso. Devuelve el `userId`.
 * Lanza `InvalidVerificationTokenError` si no existe, expiró o ya se usó.
 */
export async function consumeVerificationToken(
  prisma: PrismaClient,
  rawToken: string,
  type: VerificationTokenType,
): Promise<string> {
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash: hashToken(rawToken) },
  });

  if (!record || record.type !== type || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw new InvalidVerificationTokenError();
  }

  await prisma.verificationToken.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  return record.userId;
}
