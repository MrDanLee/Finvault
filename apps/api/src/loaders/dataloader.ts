/**
 * DataLoader minimalista (patrón de Facebook) sin dependencias externas.
 *
 * Agrupa muchas llamadas individuales `load(key)` que ocurren en el mismo "tick"
 * en UNA sola consulta por lotes (`batchFn`). Si 10 componentes piden cada uno
 * una categoría distinta, en vez de 10 queries se hace 1 con los 10 IDs.
 * Además memoiza por clave dentro de su vida (deduplicación).
 */
export interface BatchLoader<K, V> {
  load: (key: K) => Promise<V | undefined>;
  loadMany: (keys: K[]) => Promise<(V | undefined)[]>;
}

interface Pending<K, V> {
  key: K;
  resolve: (value: V | undefined) => void;
  reject: (err: unknown) => void;
}

export function createBatchLoader<K, V>(
  batchFn: (keys: K[]) => Promise<Map<K, V>>,
): BatchLoader<K, V> {
  let queue: Pending<K, V>[] = [];
  let scheduled = false;
  const cache = new Map<K, Promise<V | undefined>>();

  function dispatch(): void {
    const batch = queue;
    queue = [];
    scheduled = false;
    const keys = [...new Set(batch.map((b) => b.key))];
    batchFn(keys)
      .then((map) => batch.forEach((b) => b.resolve(map.get(b.key))))
      .catch((err: unknown) => batch.forEach((b) => b.reject(err)));
  }

  function load(key: K): Promise<V | undefined> {
    const cached = cache.get(key);
    if (cached) return cached;
    const promise = new Promise<V | undefined>((resolve, reject) => {
      queue.push({ key, resolve, reject });
    });
    cache.set(key, promise);
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(dispatch);
    }
    return promise;
  }

  return {
    load,
    loadMany: (keys) => Promise.all(keys.map(load)),
  };
}
