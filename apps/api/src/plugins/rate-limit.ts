import fp from 'fastify-plugin';
import rateLimit from '@fastify/rate-limit';
import { Redis } from 'ioredis';

/**
 * Rate limiting global con backend Redis (ventana deslizante).
 *
 * - En producción/desarrollo usa Redis para que el límite sea consistente entre
 *   múltiples instancias del servidor.
 * - En tests usa el almacén en memoria (no requiere Redis).
 *
 * Las rutas sensibles (login, registro, reset) aplican límites más estrictos
 * mediante `config.rateLimit` en su definición.
 */
export const rateLimitPlugin = fp(async (fastify) => {
  const useRedis = fastify.env.NODE_ENV !== 'test';

  const redis = useRedis
    ? new Redis(fastify.env.REDIS_URL, {
        connectTimeout: 500,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        lazyConnect: true,
      })
    : undefined;

  if (redis) {
    redis.on('error', (err: Error) => fastify.log.warn({ err }, 'Redis (rate-limit) error'));
    try {
      await redis.connect();
    } catch (err) {
      fastify.log.warn({ err }, 'Redis no disponible: rate-limit usará memoria');
    }
  }

  await fastify.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
    ...(redis?.status === 'ready' ? { redis } : {}),
    nameSpace: 'finvault-rl:',
    // Cuenta el límite por USUARIO autenticado (justo entre dispositivos) y, si
    // no hay sesión, por IP. Con backend Redis el conteo es consistente entre
    // todas las instancias del servidor (rate limiting distribuido).
    keyGenerator: (request) => request.authUser?.id ?? request.ip,
    // En tests desactivamos el límite para no interferir con la batería de pruebas.
    ...(useRedis ? {} : { allowList: () => true }),
  });

  if (redis) {
    fastify.addHook('onClose', () => {
      redis.disconnect();
    });
  }
});
