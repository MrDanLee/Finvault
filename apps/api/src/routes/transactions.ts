import type { FastifyPluginAsync } from 'fastify';
import { createTransactionSchema, updateTransactionSchema } from '../schemas/transaction.js';
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getTransaction,
  listTransactionsByUser,
  toTransactionDTO,
} from '../services/transaction.service.js';
import { NotFoundError } from '../services/account.service.js';

/**
 * Endpoints de transacciones. Crear/editar/eliminar actualizan el saldo de la
 * cuenta de forma atómica (ver transaction.service).
 */
export const transactionRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/transactions', async (request, reply) => {
    const txs = await listTransactionsByUser(fastify.prisma, request.authUser!.id);
    return reply.send({ transactions: txs.map(toTransactionDTO) });
  });

  fastify.get('/transactions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const tx = await getTransaction(fastify.prisma, request.authUser!.id, id);
      return reply.send({ transaction: toTransactionDTO(tx) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/transactions', async (request, reply) => {
    const parsed = createTransactionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const tx = await createTransaction(fastify.prisma, request.authUser!.id, parsed.data);
      return reply.code(201).send({ transaction: toTransactionDTO(tx) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.patch('/transactions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = updateTransactionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const tx = await updateTransaction(fastify.prisma, request.authUser!.id, id, parsed.data);
      return reply.send({ transaction: toTransactionDTO(tx) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.delete('/transactions/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      await deleteTransaction(fastify.prisma, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
