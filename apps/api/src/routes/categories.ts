import type { FastifyPluginAsync } from 'fastify';
import { createCategorySchema, updateCategorySchema } from '../schemas/category.js';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  toCategoryDTO,
} from '../services/category.service.js';
import { NotFoundError } from '../services/account.service.js';

export const categoryRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/categories', async (request, reply) => {
    const categories = await listCategories(fastify.prisma, request.authUser!.id);
    return reply.send({ categories: categories.map(toCategoryDTO) });
  });

  fastify.post('/categories', async (request, reply) => {
    const parsed = createCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const category = await createCategory(fastify.prisma, request.authUser!.id, parsed.data);
    return reply.code(201).send({ category: toCategoryDTO(category) });
  });

  fastify.patch('/categories/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const category = await updateCategory(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ category: toCategoryDTO(category) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/categories/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteCategory(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
