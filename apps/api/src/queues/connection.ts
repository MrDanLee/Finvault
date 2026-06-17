import type { ConnectionOptions } from 'bullmq';
import type { Env } from '../config/env.js';

/**
 * Opciones de conexión a Redis para BullMQ, derivadas de REDIS_URL.
 *
 * Pasamos opciones (no una instancia de ioredis) para que BullMQ gestione la
 * conexión y su ciclo de vida. `maxRetriesPerRequest: null` es obligatorio:
 * BullMQ usa comandos bloqueantes para esperar trabajos.
 */
export function queueConnection(env: Env): ConnectionOptions {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    ...(url.password ? { password: url.password } : {}),
    ...(url.username ? { username: url.username } : {}),
    maxRetriesPerRequest: null,
  };
}
