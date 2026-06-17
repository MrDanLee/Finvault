import type { Redis } from 'ioredis';
import { createSingleFlight } from './singleflight.js';

/**
 * Caché de aplicación (patrón cache-aside).
 *
 * `getOrSet` es el método estrella: si el dato está en caché lo devuelve al
 * instante; si no, ejecuta la función, guarda el resultado con un TTL y lo
 * devuelve. `delByPrefix` invalida grupos de claves relacionadas.
 */
export interface Cache {
  get: <T>(key: string) => Promise<T | null>;
  set: <T>(key: string, value: T, ttlSeconds: number) => Promise<void>;
  del: (key: string) => Promise<void>;
  delByPrefix: (prefix: string) => Promise<void>;
  getOrSet: <T>(key: string, ttlSeconds: number, fn: () => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
}

function withGetOrSet(base: Omit<Cache, 'getOrSet'>): Cache {
  // Coalesce las recomputaciones concurrentes de la misma clave (single-flight).
  const flight = createSingleFlight<unknown>();
  return {
    ...base,
    getOrSet: async (key, ttlSeconds, fn) => {
      const cached = await base.get<unknown>(key);
      if (cached !== null) return cached as Awaited<ReturnType<typeof fn>>;
      const fresh = await flight(key, async () => {
        const value = await fn();
        await base.set(key, value, ttlSeconds);
        return value;
      });
      return fresh as Awaited<ReturnType<typeof fn>>;
    },
  };
}

/**
 * Caché de dos niveles (cache-aside multinivel):
 *  - L1 en memoria del proceso (~1ms), TTL corto.
 *  - L2 compartida (Redis, ~5ms), TTL completo.
 *
 * Lectura: si no está en L1, busca en L2 y rellena L1; si tampoco, va a la BD.
 * Escritura/invalidación: se propaga a ambos niveles. L1 absorbe los picos de
 * lecturas repetidas sin golpear Redis; L2 mantiene coherencia entre instancias.
 */
export function createTieredCache(l1: Cache, l2: Cache, l1TtlSeconds = 30): Cache {
  const flight = createSingleFlight<unknown>();
  return {
    get: async <T>(key: string) => {
      const hot = await l1.get<T>(key);
      if (hot !== null) return hot;
      const warm = await l2.get<T>(key);
      if (warm !== null) await l1.set(key, warm, l1TtlSeconds);
      return warm;
    },
    set: async (key, value, ttlSeconds) => {
      await Promise.all([
        l1.set(key, value, Math.min(ttlSeconds, l1TtlSeconds)),
        l2.set(key, value, ttlSeconds),
      ]);
    },
    del: async (key) => {
      await Promise.all([l1.del(key), l2.del(key)]);
    },
    delByPrefix: async (prefix) => {
      await Promise.all([l1.delByPrefix(prefix), l2.delByPrefix(prefix)]);
    },
    getOrSet: async (key, ttlSeconds, fn) => {
      const hot = await l1.get<Awaited<ReturnType<typeof fn>>>(key);
      if (hot !== null) return hot;
      const warm = await l2.get<Awaited<ReturnType<typeof fn>>>(key);
      if (warm !== null) {
        await l1.set(key, warm, l1TtlSeconds);
        return warm;
      }
      const fresh = (await flight(key, async () => {
        const value = await fn();
        await Promise.all([
          l1.set(key, value, Math.min(ttlSeconds, l1TtlSeconds)),
          l2.set(key, value, ttlSeconds),
        ]);
        return value;
      })) as Awaited<ReturnType<typeof fn>>;
      return fresh;
    },
    close: async () => {
      await Promise.all([l1.close(), l2.close()]);
    },
  };
}

/** Caché en memoria del proceso, con expiración. Usada en tests (sin Redis). */
export function createMemoryCache(): Cache {
  const store = new Map<string, { value: unknown; expiresAt: number }>();

  return withGetOrSet({
    get: <T>(key: string) => {
      const entry = store.get(key);
      if (!entry) return Promise.resolve(null);
      if (entry.expiresAt < Date.now()) {
        store.delete(key);
        return Promise.resolve(null);
      }
      return Promise.resolve(entry.value as T);
    },
    set: (key, value, ttlSeconds) => {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
      return Promise.resolve();
    },
    del: (key) => {
      store.delete(key);
      return Promise.resolve();
    },
    delByPrefix: (prefix) => {
      for (const key of store.keys()) {
        if (key.startsWith(prefix)) store.delete(key);
      }
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  });
}

/**
 * Caché sobre Redis. Si Redis no está disponible, degrada con elegancia: las
 * lecturas fallan a `null` (miss) y las escrituras se ignoran, de modo que la
 * app sigue funcionando yendo siempre a la base de datos.
 */
export function createRedisCache(redis: Redis, namespace = 'finvault:cache:'): Cache {
  const k = (key: string) => `${namespace}${key}`;
  const ready = () => redis.status === 'ready';

  return withGetOrSet({
    get: async <T>(key: string) => {
      if (!ready()) return null;
      try {
        const raw = await redis.get(k(key));
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    set: async (key, value, ttlSeconds) => {
      if (!ready()) return;
      try {
        await redis.set(k(key), JSON.stringify(value), 'EX', ttlSeconds);
      } catch {
        /* ignora errores de caché: no deben tumbar la petición */
      }
    },
    del: async (key) => {
      if (!ready()) return;
      try {
        await redis.del(k(key));
      } catch {
        /* noop */
      }
    },
    delByPrefix: async (prefix) => {
      if (!ready()) return;
      try {
        const pattern = `${namespace}${prefix}*`;
        let cursor = '0';
        do {
          const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
          cursor = next;
          if (keys.length > 0) await redis.del(...keys);
        } while (cursor !== '0');
      } catch {
        /* noop */
      }
    },
    close: () => Promise.resolve(),
  });
}
