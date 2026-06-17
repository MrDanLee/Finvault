import type { FastifyPluginAsync } from 'fastify';
import { createAccountSchema, updateAccountSchema } from '../schemas/account.js';
import {
  listAccounts,
  getAccount,
  createAccount,
  updateAccount,
  deleteAccount,
  toAccountDTO,
  NotFoundError,
} from '../services/account.service.js';

/**
 * CRUD de cuentas bancarias. Todas las rutas requieren autenticación y operan
 * solo sobre las cuentas del usuario autenticado.
 */
export const accountRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/accounts', async (request, reply) => {
    const accounts = await listAccounts(fastify.prisma, request.authUser!.id);
    return reply.send({ accounts: accounts.map(toAccountDTO) });
  });

  fastify.get('/accounts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const account = await getAccount(fastify.prisma, request.authUser!.id, id);
      return reply.send({ account: toAccountDTO(account) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/accounts', async (request, reply) => {
    const parsed = createAccountSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const account = await createAccount(fastify.prisma, request.authUser!.id, parsed.data);
    return reply.code(201).send({ account: toAccountDTO(account) });
  });

  fastify.patch('/accounts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateAccountSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const account = await updateAccount(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ account: toAccountDTO(account) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/accounts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteAccount(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
