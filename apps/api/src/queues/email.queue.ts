import { Queue, Worker, type Job } from 'bullmq';
import type { FastifyBaseLogger } from 'fastify';
import type { Env } from '../config/env.js';
import { sendMail, type MailMessage } from '../services/mailer.js';
import { queueConnection } from './connection.js';

export type EmailJobData = MailMessage;

export const EMAIL_QUEUE = 'emails';

/**
 * Cola de emails.
 *
 * Enviar un email es lento y puede fallar (el servidor SMTP no responde). En vez
 * de hacer esperar al usuario, encolamos el email y un *worker* lo procesa en
 * segundo plano, con reintentos automáticos.
 *
 * En tests no hay infraestructura de cola: enviamos el email en el momento
 * (inline) para que los flujos sigan siendo verificables sin Redis.
 */
export interface EmailQueue {
  enqueue: (job: EmailJobData) => Promise<void>;
  close: () => Promise<void>;
}

export function createEmailQueue(env: Env, log: FastifyBaseLogger): EmailQueue {
  if (env.NODE_ENV === 'test') {
    return {
      enqueue: (job) => sendMail(log, env, job),
      close: () => Promise.resolve(),
    };
  }

  const connection = queueConnection(env);
  const queue = new Queue<EmailJobData>(EMAIL_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 500,
    },
  });

  const worker = new Worker<EmailJobData>(
    EMAIL_QUEUE,
    async (job: Job<EmailJobData>) => {
      await sendMail(log, env, job.data);
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => {
    log.error({ jobId: job?.id, err }, 'Email job falló');
  });

  return {
    enqueue: async (job) => {
      await queue.add('send', job);
    },
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
