import type { FastifyPluginAsync } from 'fastify';
import { createBudgetSchema, updateBudgetSchema } from '../schemas/budget.js';
import {
  listBudgetsWithStatus,
  createBudget,
  updateBudget,
  deleteBudget,
  toBudgetStatus,
} from '../services/budget.service.js';
import { NotFoundError } from '../services/account.service.js';

export const budgetRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/budgets', async (request, reply) => {
    const budgets = await listBudgetsWithStatus(fastify.prisma, request.authUser!.id);
    return reply.send({ budgets });
  });

  fastify.post('/budgets', async (request, reply) => {
    const parsed = createBudgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const budget = await createBudget(fastify.prisma, request.authUser!.id, parsed.data);
    return reply.code(201).send({ budget: toBudgetStatus(budget, 0) });
  });

  fastify.patch('/budgets/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateBudgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const budget = await updateBudget(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ budget: toBudgetStatus(budget, 0) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/budgets/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteBudget(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
