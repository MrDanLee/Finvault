import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../config/env.js';
import { sendMail, type MailMessage } from '../services/mailer.js';
import { createJobQueue, type JobQueue } from './factory.js';

export type EmailJobData = MailMessage;
export type EmailQueue = JobQueue<EmailJobData>;

export const EMAIL_QUEUE = 'emails';

/**
 * Cola de emails: enviar un email es lento y puede fallar, así que lo encolamos
 * y un worker lo procesa en segundo plano con reintentos automáticos.
 */
export function createEmailQueue(env: Env, log: FastifyBaseLogger): EmailQueue {
  return createJobQueue<EmailJobData>(EMAIL_QUEUE, (data) => sendMail(log, env, data), env, log);
}
