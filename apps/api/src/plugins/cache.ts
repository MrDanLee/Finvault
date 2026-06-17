import fp from 'fastify-plugin';
import { Redis } from 'ioredis';
import { createMemoryCache, createRedisCache, type Cache } from '../cache/cache.js';

/**
 * Decora la instancia con una caché (`fastify.cache`).
 * - En tests: caché en memoria (no requiere Redis).
 * - En desarrollo/producción: caché sobre Redis, con degradación elegante si
 *   Redis no está disponible.
 */
export const cachePlugin = fp(async (fastify) => {
  if (fastify.env.NODE_ENV === 'test') {
    fastify.decorate('cache', createMemoryCache());
    return;
  }

  const redis = new Redis(fastify.env.REDIS_URL, {
    connectTimeout: 500,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
  });
  redis.on('error', (err: Error) => fastify.log.warn({ err }, 'Redis (cache) error'));
  try {
    await redis.connect();
  } catch (err) {
    fastify.log.warn({ err }, 'Redis no disponible: la caché irá siempre a la BD');
  }

  const cache: Cache = createRedisCache(redis);
  fastify.decorate('cache', cache);

  fastify.addHook('onClose', () => {
    redis.disconnect();
  });
});
