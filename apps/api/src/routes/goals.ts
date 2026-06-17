import type { FastifyPluginAsync } from 'fastify';
import { createGoalSchema, updateGoalSchema, contributeGoalSchema } from '../schemas/goal.js';
import {
  listGoals,
  createGoal,
  updateGoal,
  contributeToGoal,
  deleteGoal,
  toGoalDTO,
} from '../services/goal.service.js';
import { NotFoundError } from '../services/account.service.js';
import { eventBus } from '../events/bus.js';

export const goalRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/goals', async (request, reply) => {
    const goals = await listGoals(fastify.prisma, request.authUser!.id);
    return reply.send({ goals: goals.map((g) => toGoalDTO(g)) });
  });

  fastify.post('/goals', async (request, reply) => {
    const parsed = createGoalSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const goal = await createGoal(fastify.prisma, request.authUser!.id, parsed.data);
    return reply.code(201).send({ goal: toGoalDTO(goal) });
  });

  fastify.patch('/goals/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateGoalSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const goal = await updateGoal(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ goal: toGoalDTO(goal) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/goals/:id/contribute', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = contributeGoalSchema.safeParse(request.body);
    if (!parsed.success) return reply.badRequest('Importe inválido');
    try {
      const goal = await contributeToGoal(
        fastify.prisma,
        request.authUser!.id,
        id,
        parsed.data.amountCents,
      );
      if (goal.completed) {
        eventBus.emit('goal.reached', {
          userId: goal.userId,
          goalId: goal.id,
          name: goal.name,
        });
      }
      return reply.send({ goal: toGoalDTO(goal) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/goals/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteGoal(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
