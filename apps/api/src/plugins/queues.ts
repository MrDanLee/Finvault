import fp from 'fastify-plugin';
import { createEmailQueue, type EmailQueue } from '../queues/email.queue.js';
import {
  createReportsQueue,
  WEEKLY_REPORT_CRON,
  type ReportsQueue,
} from '../queues/reports.queue.js';

/** Conjunto de colas de la aplicación, accesible como `fastify.queues`. */
export interface AppQueues {
  email: EmailQueue;
  reports: ReportsQueue;
}

/**
 * Registra las colas de trabajos en segundo plano (Bull), programa los trabajos
 * periódicos y cierra todo limpiamente al apagar el servidor.
 */
export const queuesPlugin = fp(async (fastify) => {
  const email = createEmailQueue(fastify.env, fastify.log);
  const reports = createReportsQueue(fastify.env, fastify.log, { prisma: fastify.prisma, email });

  const queues: AppQueues = { email, reports };
  fastify.decorate('queues', queues);

  // Programa el envío de resúmenes semanales (excepto en tests).
  if (fastify.env.NODE_ENV !== 'test') {
    await reports.scheduleRepeatable('weekly-summary-dispatch', WEEKLY_REPORT_CRON, {
      kind: 'dispatch',
    });
  }

  fastify.addHook('onClose', async () => {
    await Promise.all([queues.email.close(), queues.reports.close()]);
  });
});
