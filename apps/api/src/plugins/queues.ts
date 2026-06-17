import fp from 'fastify-plugin';
import { createEmailQueue, type EmailQueue } from '../queues/email.queue.js';

/** Conjunto de colas de la aplicación, accesible como `fastify.queues`. */
export interface AppQueues {
  email: EmailQueue;
}

/**
 * Registra las colas de trabajos en segundo plano (Bull) y las cierra
 * limpiamente al apagar el servidor.
 */
export const queuesPlugin = fp((fastify, _opts, done) => {
  const queues: AppQueues = {
    email: createEmailQueue(fastify.env, fastify.log),
  };

  fastify.decorate('queues', queues);

  fastify.addHook('onClose', async () => {
    await queues.email.close();
  });

  done();
});
