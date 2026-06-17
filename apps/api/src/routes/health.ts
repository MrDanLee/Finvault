import type { FastifyPluginAsync } from 'fastify';

/**
 * Rutas de salud del servicio.
 *  - GET /health  → liveness: el proceso está vivo.
 *  - GET /ready   → readiness: el servicio puede atender tráfico.
 * En fases posteriores /ready comprobará la conexión a PostgreSQL y Redis.
 */
export const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/health', async () => ({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  fastify.get('/ready', async () => ({
    status: 'ready',
    timestamp: new Date().toISOString(),
  }));
};
