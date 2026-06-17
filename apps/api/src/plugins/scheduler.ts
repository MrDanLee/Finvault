import fp from 'fastify-plugin';
import cron, { type ScheduledTask } from 'node-cron';
import { processDueRecurring } from '../services/recurring.service.js';

/**
 * Scheduler de tareas periódicas.
 *
 * Cada hora procesa las transacciones recurrentes vencidas. Se desactiva en
 * tests. En la fase 4 estas tareas migrarán a una cola (Bull) para escalar a
 * múltiples instancias sin duplicar trabajo.
 */
export const schedulerPlugin = fp(async (fastify) => {
  if (fastify.env.NODE_ENV === 'test') {
    return;
  }

  const task: ScheduledTask = cron.schedule('0 * * * *', () => {
    void processDueRecurring(fastify.prisma, fastify.log).then((n) => {
      if (n > 0) fastify.log.info({ processed: n }, 'Recurrencias procesadas');
    });
  });

  fastify.addHook('onClose', () => {
    task.stop();
  });
});
