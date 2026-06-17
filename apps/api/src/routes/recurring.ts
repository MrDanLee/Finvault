import type { FastifyPluginAsync } from 'fastify';
import { createRecurringSchema } from '../schemas/recurring.js';
import {
  listRecurring,
  createRecurring,
  deleteRecurring,
  processDueRecurring,
} from '../services/recurring.service.js';
import { NotFoundError } from '../services/account.service.js';

function toDTO(r: {
  id: string;
  accountId: string;
  categoryId: string | null;
  type: string;
  amountCents: number;
  description: string;
  frequency: string;
  nextRun: Date;
  lastRun: Date | null;
  active: boolean;
}) {
  return {
    id: r.id,
    accountId: r.accountId,
    categoryId: r.categoryId,
    type: r.type,
    amountCents: r.amountCents,
    description: r.description,
    frequency: r.frequency,
    nextRun: r.nextRun.toISOString(),
    lastRun: r.lastRun?.toISOString() ?? null,
    active: r.active,
  };
}

export const recurringRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/recurring', async (request, reply) => {
    const items = await listRecurring(fastify.prisma, request.authUser!.id);
    return reply.send({ recurring: items.map(toDTO) });
  });

  fastify.post('/recurring', async (request, reply) => {
    const parsed = createRecurringSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const item = await createRecurring(fastify.prisma, request.authUser!.id, parsed.data);
      return reply.code(201).send({ recurring: toDTO(item) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/recurring/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteRecurring(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  /** Dispara manualmente el procesamiento de recurrencias vencidas (admin/debug). */
  fastify.post(
    '/recurring/process',
    { preHandler: fastify.authorize('ADMIN', 'SUPER_ADMIN') },
    async (_request, reply) => {
      const processed = await processDueRecurring(fastify.prisma, fastify.log);
      return reply.send({ processed });
    },
  );
};
