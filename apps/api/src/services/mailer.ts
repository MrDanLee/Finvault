import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
}

/**
 * Envío de email.
 *
 * En esta fase no hay proveedor SMTP real: registramos el mensaje (y el enlace)
 * en el log para poder probar los flujos en local. En la fase 4 se sustituye por
 * una cola de emails con plantillas (Bull + React Email).
 */
export async function sendMail(
  log: FastifyBaseLogger,
  _env: Env,
  message: MailMessage,
): Promise<void> {
  log.info({ to: message.to, subject: message.subject }, '📧 Email (modo dev, no enviado)');
  await Promise.resolve();
}

export function buildVerificationEmail(webUrl: string, token: string): MailMessage['html'] {
  const link = `${webUrl}/auth/verify-email?token=${token}`;
  return `<p>Bienvenido a FinVault. Verifica tu email:</p><p><a href="${link}">${link}</a></p>`;
}

export function buildPasswordResetEmail(webUrl: string, token: string): MailMessage['html'] {
  const link = `${webUrl}/auth/reset-password?token=${token}`;
  return `<p>Restablece tu contraseña (el enlace caduca en 1 hora):</p><p><a href="${link}">${link}</a></p>`;
}
