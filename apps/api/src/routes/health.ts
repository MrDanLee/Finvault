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
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }));

  fastify.get('/ready', async (_request, reply) => {
    const checks: Record<string, 'ok' | 'down'> = { database: 'ok', cache: 'ok' };

    try {
      await fastify.prisma.$queryRaw`SELECT 1`;
    } catch {
      checks.database = 'down';
    }

    try {
      const probe = `health:probe:${Date.now()}`;
      await fastify.cache.set(probe, 1, 5);
      if ((await fastify.cache.get<number>(probe)) !== 1) checks.cache = 'down';
      await fastify.cache.del(probe);
    } catch {
      checks.cache = 'down';
    }

    // La BD es crítica; la caché degrada con elegancia, así que no tumba readiness.
    const ready = checks.database === 'ok';
    return reply.code(ready ? 200 : 503).send({
      status: ready ? 'ready' : 'not-ready',
      checks,
      timestamp: new Date().toISOString(),
    });
  });
};
