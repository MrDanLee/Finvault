import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { allFlags, setFlag, type FlagName } from '../services/flags.service.js';

const setFlagSchema = z.object({
  value: z.union([z.boolean(), z.number().int().min(0).max(100)]),
});

const VALID_FLAGS: FlagName[] = ['new-dashboard', 'csv-import', 'ai-categorization'];

export const flagRoutes: FastifyPluginAsync = async (fastify) => {
  // Flags efectivas para el usuario autenticado (el frontend muestra/oculta UI).
  fastify.get('/flags', { preHandler: fastify.authenticate }, async (request, reply) => {
    const flags = await allFlags(fastify.cache, request.authUser!.id);
    return reply.send({ flags });
  });

  // Cambio remoto de una flag (kill switch / rollout). Solo administradores.
  fastify.put(
    '/flags/:name',
    { preHandler: fastify.authorize('ADMIN', 'SUPER_ADMIN') },
    async (request, reply) => {
      const { name } = request.params as { name: string };
      if (!VALID_FLAGS.includes(name as FlagName)) return reply.notFound('Flag desconocida');
      const parsed = setFlagSchema.safeParse(request.body);
      if (!parsed.success) return reply.badRequest('Valor inválido (booleano o 0-100)');
      await setFlag(fastify.cache, name as FlagName, parsed.data.value);
      return reply.send({ name, value: parsed.data.value });
    },
  );
};
