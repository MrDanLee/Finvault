import fp from 'fastify-plugin';
import * as Sentry from '@sentry/node';

/**
 * Integra Sentry para captura de errores en producción.
 *
 * Si hay `SENTRY_DSN`, inicializa Sentry y engancha un manejador que reporta los
 * errores 5xx (no los 4xx, que son del cliente) con su contexto: request id,
 * usuario, ruta. Es como tener un médico monitorizando 24/7. Sin DSN, no hace
 * nada (desarrollo/tests).
 */
export const sentryPlugin = fp((fastify, _opts, done) => {
  const dsn = fastify.env.SENTRY_DSN;
  if (!dsn) {
    done();
    return;
  }

  Sentry.init({
    dsn,
    environment: fastify.env.NODE_ENV,
    tracesSampleRate: 0.1,
  });

  fastify.addHook('onError', (request, _reply, error, hookDone) => {
    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) {
      Sentry.withScope((scope) => {
        scope.setTag('requestId', request.id);
        scope.setContext('request', { method: request.method, url: request.url });
        if (request.authUser) scope.setUser({ id: request.authUser.id });
        Sentry.captureException(error);
      });
    }
    hookDone();
  });

  fastify.addHook('onClose', async () => {
    await Sentry.close(2000);
  });

  done();
});
