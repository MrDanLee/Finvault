import type { FastifyPluginAsync } from 'fastify';

/**
 * Rutas de administración. Requieren rol ADMIN o SUPER_ADMIN.
 * Demuestran el uso del guard de autorización `fastify.authorize`.
 */
export const adminRoutes: FastifyPluginAsync = async (fastify) => {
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
