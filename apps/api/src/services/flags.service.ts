import { createHash } from 'node:crypto';
import type { Cache } from '../cache/cache.js';

/**
 * Feature flags OPERATIVAS con configuración remota.
 *
 * A diferencia de las features por plan (`features.service.ts`, que dependen de
 * la suscripción), estas son interruptores de operación que se cambian SIN
 * redesplegar: kill switches y rollout gradual. Se guardan en la caché (Redis),
 * así que un cambio se propaga a todas las instancias al instante.
 */
export type FlagName = 'new-dashboard' | 'csv-import' | 'ai-categorization';

/** Valor por defecto si no hay override remoto. true/false o % de rollout (0-100). */
const FLAG_DEFAULTS: Record<FlagName, boolean | number> = {
  'new-dashboard': false,
  'csv-import': true,
  'ai-categorization': 25, // rollout gradual al 25% de usuarios
};

const flagKey = (name: FlagName) => `flag:${name}`;

/** Asigna de forma estable un usuario a un bucket 0-99 (mismo user → mismo bucket). */
function bucketOf(userId: string, name: FlagName): number {
  const hash = createHash('sha1').update(`${name}:${userId}`).digest();
  return hash.readUInt16BE(0) % 100;
}

/** Lee el valor efectivo de una flag (override remoto o default). */
export async function getFlagValue(cache: Cache, name: FlagName): Promise<boolean | number> {
  const override = await cache.get<boolean | number>(flagKey(name));
  return override ?? FLAG_DEFAULTS[name];
}

/**
 * ¿Está activa la flag para este usuario? Soporta booleano y rollout por
 * porcentaje (determinista por usuario, para que la experiencia sea estable).
 */
export async function isFlagEnabled(
  cache: Cache,
  name: FlagName,
  userId?: string,
): Promise<boolean> {
  const value = await getFlagValue(cache, name);
  if (typeof value === 'boolean') return value;
  if (!userId) return false;
  return bucketOf(userId, name) < value;
}

/** Cambia una flag en remoto (kill switch / ajuste de rollout). Sin redeploy. */
export async function setFlag(
  cache: Cache,
  name: FlagName,
  value: boolean | number,
): Promise<void> {
  // TTL largo; la flag persiste hasta que se cambie de nuevo.
  await cache.set(flagKey(name), value, 30 * 24 * 60 * 60);
}

/** Estado de todas las flags para el usuario (lo consume el frontend). */
export async function allFlags(cache: Cache, userId?: string): Promise<Record<FlagName, boolean>> {
  const names = Object.keys(FLAG_DEFAULTS) as FlagName[];
  const entries = await Promise.all(
    names.map(async (n) => [n, await isFlagEnabled(cache, n, userId)] as const),
  );
  return Object.fromEntries(entries) as Record<FlagName, boolean>;
}
