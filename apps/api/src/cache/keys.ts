import type { Cache } from './cache.js';

/**
 * Claves de caché centralizadas. Tener un único lugar evita desincronizar la
 * clave de lectura con la de invalidación (el bug clásico de los cachés).
 */
export const cacheKeys = {
  /** Prefijo de todas las estadísticas de un usuario (para invalidar en bloque). */
  statsPrefix: (userId: string) => `stats:${userId}:`,
  statsSummary: (userId: string) => `stats:${userId}:summary`,
  statsByCategory: (userId: string, type: string) => `stats:${userId}:by-category:${type}`,
  statsMonthly: (userId: string, months: number) => `stats:${userId}:monthly:${months}`,
};

/**
 * Invalida TODAS las estadísticas cacheadas de un usuario. Se llama cuando algo
 * que las afecta cambia (nueva transacción, borrado, transferencia): es
 * invalidación dirigida por eventos, no por tiempo.
 */
export async function invalidateUserStats(cache: Cache, userId: string): Promise<void> {
  await cache.delByPrefix(cacheKeys.statsPrefix(userId));
}
