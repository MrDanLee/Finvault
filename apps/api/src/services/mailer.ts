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

/** Envoltura HTML común con la marca de FinVault. */
function layout(title: string, body: string): MailMessage['html'] {
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;background:#f6f7f9;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:32px">
    <h1 style="font-size:20px;margin:0 0 16px">🏦 FinVault</h1>
    <h2 style="font-size:16px;color:#111;margin:0 0 12px">${title}</h2>
    ${body}
    <p style="font-size:12px;color:#888;margin-top:24px">Recibes este email porque tienes una cuenta en FinVault.</p>
  </div></body></html>`;
}

/** Email de aviso de seguridad (nuevo inicio de sesión, cambio de contraseña). */
export function buildSecurityAlertEmail(title: string, detail: string): MailMessage['html'] {
  return layout(title, `<p style="color:#444">${detail}</p>`);
}

/** Resumen semanal de finanzas. */
export function buildWeeklySummaryEmail(summary: {
  incomeLabel: string;
  expenseLabel: string;
  netLabel: string;
}): MailMessage['html'] {
  return layout(
    'Tu resumen semanal',
    `<table style="width:100%;border-collapse:collapse">
      <tr><td style="padding:8px 0;color:#16a34a">Ingresos</td><td style="text-align:right">${summary.incomeLabel}</td></tr>
      <tr><td style="padding:8px 0;color:#dc2626">Gastos</td><td style="text-align:right">${summary.expenseLabel}</td></tr>
      <tr><td style="padding:8px 0;font-weight:600">Balance</td><td style="text-align:right;font-weight:600">${summary.netLabel}</td></tr>
    </table>`,
  );
}
