import type { FastifyPluginAsync } from 'fastify';

/**
 * Rutas de salud del servicio (las usan Docker/Kubernetes y los balanceadores):
 *  - GET /health  → liveness: el proceso está vivo (no comprueba dependencias).
 *  - GET /ready   → readiness: puede atender tráfico (comprueba BD y caché).
 *
 * Distinguir ambas es clave: si /ready falla, el orquestador deja de enviar
 * tráfico a esta instancia, pero NO la reinicia (la BD puede estar reiniciándose);
 * si /health falla, sí la reinicia.
 */
export const healthRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/health', async () => ({
    status: 'ok',
    gitSha: fastify.env.GIT_SHA,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  fastify.get('/ready', async (_request, reply) => {
    const checks: Record<'postgres' | 'redis', 'ok' | 'down'> = {
      postgres: 'ok',
      redis: 'ok',
    };

    try {
      await fastify.prisma.$queryRaw`SELECT 1`;
    } catch {
      checks.postgres = 'down';
    }

    try {
      await fastify.checkRedis();
    } catch {
      checks.redis = 'down';
    }

    const ready = checks.postgres === 'ok' && checks.redis === 'ok';
    return reply.code(ready ? 200 : 503).send({
      status: ready ? 'ready' : 'not-ready',
      checks,
      timestamp: new Date().toISOString(),
    });
  });
};
