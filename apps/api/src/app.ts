import Fastify, { type FastifyInstance } from 'fastify';
import sensible from '@fastify/sensible';
import { buildLoggerOptions } from './utils/logger.js';
import { healthRoutes } from './routes/health.js';
import type { Env } from './config/env.js';

/**
 * Construye la instancia de Fastify con sus plugins y rutas registrados.
 * Separar la construcción del arranque (`listen`) permite reutilizar la
 * misma app en los tests sin abrir un puerto real.
 */
export async function buildApp(env: Env): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(env),
    // Genera un request-id por petición (base para el tracing de la fase 7)
    requestIdHeader: 'x-request-id',
    disableRequestLogging: false,
  });

  // Plugins base
  await app.register(sensible);

  // Rutas
  await app.register(healthRoutes);

  return app;
}
