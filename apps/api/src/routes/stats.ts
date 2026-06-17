import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { startOfMonth, endOfMonth } from '@finvault/shared';
import { dashboardSummary, categoryBreakdown, monthlyTrend } from '../services/stats.service.js';

export const statsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/stats/summary', async (request, reply) => {
    const summary = await dashboardSummary(fastify.prisma, request.authUser!.id);
    return reply.send(summary);
  });

  fastify.get('/stats/by-category', async (request, reply) => {
    const parsed = z
      .object({
        type: z.enum(['INCOME', 'EXPENSE']).default('EXPENSE'),
        from: z.coerce.date().optional(),
        to: z.coerce.date().optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) return reply.badRequest('Parámetros inválidos');

    const now = new Date();
    const start = parsed.data.from ?? startOfMonth(now);
    const end = parsed.data.to ?? endOfMonth(now);
    const slices = await categoryBreakdown(
      fastify.prisma,
      request.authUser!.id,
      parsed.data.type,
      start,
      end,
    );
    return reply.send({ slices });
  });

  fastify.get('/stats/monthly', async (request, reply) => {
    const parsed = z
      .object({ months: z.coerce.number().int().min(1).max(24).default(6) })
      .safeParse(request.query);
    if (!parsed.success) return reply.badRequest('Parámetros inválidos');

    const points = await monthlyTrend(fastify.prisma, request.authUser!.id, parsed.data.months);
    return reply.send({ points });
  });
};
