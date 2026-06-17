import type { Redis } from 'ioredis';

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
  return {
    ...base,
    getOrSet: async (key, ttlSeconds, fn) => {
      const cached = await base.get<unknown>(key);
      if (cached !== null) return cached as Awaited<ReturnType<typeof fn>>;
      const fresh = await fn();
      await base.set(key, fresh, ttlSeconds);
      return fresh;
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
