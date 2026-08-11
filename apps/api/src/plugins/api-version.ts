import fp from 'fastify-plugin';

/** Versión actual de la API. Subir a 2 cuando haya cambios incompatibles. */
export const API_VERSION = 1;

/**
 * Versionado de la API.
 *
 * - Añade `X-API-Version` a todas las respuestas para que los clientes sepan
 *   contra qué versión hablan.
 * - Expone `GET /version` (no autenticada) con la versión de API y el SHA desplegado.
 *
 * Estrategia hacia adelante: los cambios incompatibles se publican bajo un nuevo
 * prefijo de URL (`/v2/...`) manteniendo `/v1` durante el periodo de deprecación.
 * Ver docs/ops/api-versioning.md.
 */
export const apiVersionPlugin = fp((fastify, _opts, done) => {
  fastify.addHook('onSend', (_request, reply, payload, hookDone) => {
    reply.header('X-API-Version', String(API_VERSION));
    hookDone(null, payload);
  });

  fastify.get('/version', async () => ({
    apiVersion: API_VERSION,
    gitSha: fastify.env.GIT_SHA,
    environment: fastify.env.NODE_ENV,
  }));

  done();
});
