/**
 * Single-flight (coalescing de peticiones): si varias llamadas piden la misma
 * clave a la vez, solo se ejecuta `fn` UNA vez y todas comparten su resultado.
 *
 * Evita la "estampida de caché": cuando una clave caduca y llegan 100 peticiones
 * simultáneas, sin esto las 100 recomputarían (100 queries); con esto, 1.
 */
export function createSingleFlight<V>(): (key: string, fn: () => Promise<V>) => Promise<V> {
  const inFlight = new Map<string, Promise<V>>();

  return (key, fn) => {
    const existing = inFlight.get(key);
    if (existing) return existing;

    const promise = fn().finally(() => inFlight.delete(key));
    inFlight.set(key, promise);
    return promise;
  };
}
