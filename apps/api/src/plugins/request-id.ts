import fp from 'fastify-plugin';

/**
 * Correlation IDs para tracing distribuido.
 *
 * Cada petición lleva un id único (`x-request-id`). Si el cliente o un proxy ya
 * lo envía, lo respetamos (para seguir la traza a través de varios servicios);
 * si no, Fastify genera uno. Lo devolvemos en la respuesta para que el cliente
 * pueda correlacionar sus errores con nuestros logs, donde ya aparece como
 * `req.id`.
 */
export const requestIdPlugin = fp(async (fastify) => {
  fastify.addHook('onRequest', (request, reply, done) => {
    reply.header('x-request-id', request.id);
    done();
  });
});
