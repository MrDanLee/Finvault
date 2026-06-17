import type { FastifyPluginAsync } from 'fastify';
import {
  listNotifications,
  countUnread,
  markRead,
  markAllRead,
  deleteNotification,
  toNotificationDTO,
} from '../services/notification.service.js';
import { NotFoundError } from '../services/account.service.js';

export const notificationRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/notifications', async (request, reply) => {
    const q = request.query as { cursor?: string; limit?: string; unread?: string };
    const limit = Math.min(Math.max(Number(q.limit) || 20, 1), 50);
    const { items, nextCursor } = await listNotifications(fastify.prisma, request.authUser!.id, {
      limit,
      ...(q.cursor ? { cursor: q.cursor } : {}),
      unreadOnly: q.unread === 'true',
    });
    return reply.send({ notifications: items.map(toNotificationDTO), nextCursor });
  });

  fastify.get('/notifications/unread-count', async (request, reply) => {
    const count = await countUnread(fastify.prisma, request.authUser!.id);
    return reply.send({ count });
  });

  fastify.patch('/notifications/:id/read', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const n = await markRead(fastify.prisma, request.authUser!.id, id);
      return reply.send({ notification: toNotificationDTO(n) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/notifications/read-all', async (request, reply) => {
    const count = await markAllRead(fastify.prisma, request.authUser!.id);
    return reply.send({ count });
  });

  fastify.delete('/notifications/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteNotification(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
