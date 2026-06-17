import type { FastifyPluginAsync } from 'fastify';
import { businessMetrics } from '../services/business-metrics.service.js';

/**
 * Rutas de administración. Requieren rol ADMIN o SUPER_ADMIN.
 * Demuestran el uso del guard de autorización `fastify.authorize`.
 */
export const adminRoutes: FastifyPluginAsync = async (fastify) => {
  // Métricas de negocio (adopción, retención, MRR). Solo administradores.
  fastify.get(
    '/admin/analytics',
    { preHandler: fastify.authorize('ADMIN', 'SUPER_ADMIN') },
    async (_request, reply) => {
      const metrics = await businessMetrics(fastify.prismaRead);
      return reply.send({ metrics });
    },
  );

  fastify.get(
    '/admin/users',
    { preHandler: fastify.authorize('ADMIN', 'SUPER_ADMIN') },
    async (_request, reply) => {
      const users = await fastify.prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerified: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      return reply.send({ users });
    },
  );
};
