import type { FastifyPluginAsync } from 'fastify';
import { createTagSchema, setTransactionTagsSchema } from '../schemas/tag.js';
import {
  listTags,
  createTag,
  deleteTag,
  setTransactionTags,
  toTagDTO,
  DuplicateTagError,
} from '../services/tag.service.js';
import { NotFoundError } from '../services/account.service.js';

export const tagRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/tags', async (request, reply) => {
    const tags = await listTags(fastify.prisma, request.authUser!.id);
    return reply.send({ tags: tags.map(toTagDTO) });
  });

  fastify.post('/tags', async (request, reply) => {
    const parsed = createTagSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const tag = await createTag(fastify.prisma, request.authUser!.id, parsed.data);
      return reply.code(201).send({ tag: toTagDTO(tag) });
    } catch (err) {
      if (err instanceof DuplicateTagError) return reply.conflict(err.message);
      throw err;
    }
  });

  fastify.delete('/tags/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteTag(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.put('/transactions/:id/tags', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = setTransactionTagsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest('Lista de etiquetas inválida');
    }
    try {
      const tags = await setTransactionTags(
        fastify.prisma,
        request.authUser!.id,
        id,
        parsed.data.tagIds,
      );
      return reply.send({ tags });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
