import type { FastifyPluginAsync } from 'fastify';
import { getActivityFeed } from '../services/activity.service.js';

export const activityRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/activity', async (request, reply) => {
    const q = request.query as { limit?: string };
    const limit = Math.min(Math.max(Number(q.limit) || 30, 1), 100);
    const entries = await getActivityFeed(fastify.prisma, request.authUser!.id, limit);
    return reply.send({ activity: entries });
  });
};
