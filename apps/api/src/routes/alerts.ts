import type { FastifyPluginAsync } from 'fastify';
import { createAlertSchema, updateAlertSchema } from '../schemas/alert.js';
import {
  listAlertRules,
  createAlertRule,
  updateAlertRule,
  deleteAlertRule,
  toAlertDTO,
} from '../services/alert.service.js';
import { NotFoundError } from '../services/account.service.js';

export const alertRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/alerts', async (request, reply) => {
    const rules = await listAlertRules(fastify.prisma, request.authUser!.id);
    return reply.send({ alerts: rules.map(toAlertDTO) });
  });

  fastify.post('/alerts', async (request, reply) => {
    const parsed = createAlertSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const rule = await createAlertRule(fastify.prisma, request.authUser!.id, parsed.data);
    return reply.code(201).send({ alert: toAlertDTO(rule) });
  });

  fastify.patch('/alerts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateAlertSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const rule = await updateAlertRule(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ alert: toAlertDTO(rule) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/alerts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteAlertRule(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
