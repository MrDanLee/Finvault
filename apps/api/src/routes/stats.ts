import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { startOfMonth, endOfMonth } from '@finvault/shared';
import { dashboardSummary, categoryBreakdown, monthlyTrend } from '../services/stats.service.js';
import { requireFeature } from '../services/billing/features.service.js';

export const statsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/stats/summary', async (request, reply) => {
    const userId = request.authUser!.id;
    // El resumen es caro (varias agregaciones) y se pide en cada carga del
    // dashboard: lo cacheamos 60s. Se invalida al crear/borrar transacciones.
    const summary = await fastify.cache.getOrSet(`stats:${userId}:summary`, 60, () =>
      dashboardSummary(fastify.prisma, userId),
    );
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

  // Proyección de gasto: función premium, solo para planes con analítica avanzada.
  fastify.get(
    '/stats/forecast',
    { preHandler: requireFeature(fastify, 'advancedAnalytics') },
    async (request, reply) => {
      const summary = await dashboardSummary(fastify.prisma, request.authUser!.id);
      const projectedMonthlyExpenseCents = summary.dailyAvgExpenseCents * 30;
      return reply.send({
        projectedMonthlyExpenseCents,
        basedOnDailyAvgCents: summary.dailyAvgExpenseCents,
      });
    },
  );
};
