import type { FastifyPluginAsync } from 'fastify';
import { createTransactionSchema, updateTransactionSchema } from '../schemas/transaction.js';
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getTransaction,
  queryTransactions,
  fullTextSearch,
  toTransactionDTO,
} from '../services/transaction.service.js';
import { transactionQuerySchema } from '../schemas/transaction-query.js';
import { z } from 'zod';
import { NotFoundError } from '../services/account.service.js';
import { createTransferSchema } from '../schemas/transfer.js';
import { createTransfer, TransferError } from '../services/transfer.service.js';
import { transactionsToCSV, transactionsToPDF } from '../services/export.service.js';
import { importTransactionsFromCSV } from '../services/import.service.js';
import { eventBus } from '../events/bus.js';
import { emitToUser } from '../realtime/emit.js';
import { invalidateUserStats } from '../cache/keys.js';

/**
 * Endpoints de transacciones. Crear/editar/eliminar actualizan el saldo de la
 * cuenta de forma atómica (ver transaction.service).
 */
export const transactionRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  fastify.get('/transactions', async (request, reply) => {
    const parsed = transactionQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const { limit, cursor, ...filters } = parsed.data;
    const { items, nextCursor } = await queryTransactions(
      fastify.prisma,
      request.authUser!.id,
      filters,
      limit,
      cursor,
    );
    return reply.send({ transactions: items.map(toTransactionDTO), nextCursor });
  });

  fastify.get('/transactions/search', async (request, reply) => {
    const parsed = z
      .object({
        q: z.string().min(1).max(100),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .safeParse(request.query);
    if (!parsed.success) {
      return reply.badRequest('Parámetro de búsqueda inválido');
    }
    const results = await fullTextSearch(
      fastify.prisma,
      request.authUser!.id,
      parsed.data.q,
      parsed.data.limit,
    );
    return reply.send({ transactions: results.map(toTransactionDTO) });
  });

  fastify.get('/transactions/export', async (request, reply) => {
    const parsed = z
      .object({ format: z.enum(['csv', 'pdf']).default('csv') })
      .safeParse(request.query);
    if (!parsed.success) return reply.badRequest('Formato inválido');

    const userId = request.authUser!.id;
    // Eager loading: traemos la categoría en la MISMA query (JOIN) en vez de
    // hacer una consulta extra por categoría (evita el problema N+1).
    const rows = await fastify.prisma.transaction.findMany({
      where: { userId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: 10000,
      include: { category: { select: { name: true } } },
    });
    const txs = rows.map(({ category: _category, ...tx }) => tx);
    const names = new Map(
      rows
        .filter((r) => r.categoryId && r.category)
        .map((r) => [r.categoryId as string, r.category!.name]),
    );

    if (parsed.data.format === 'pdf') {
      const pdf = await transactionsToPDF(txs, names);
      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', 'attachment; filename="transacciones.pdf"')
        .send(pdf);
    }

    const csv = transactionsToCSV(txs, names);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="transacciones.csv"')
      .send(csv);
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
      eventBus.emit('transaction.created', {
        userId: tx.userId,
        transactionId: tx.id,
        accountId: tx.accountId,
        categoryId: tx.categoryId,
        type: tx.type,
        amountCents: tx.amountCents,
      });
      return reply.code(201).send({ transaction: toTransactionDTO(tx) });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/transactions/import', async (request, reply) => {
    const parsed = z
      .object({ accountId: z.string().min(1), csv: z.string().min(1).max(5_000_000) })
      .safeParse(request.body);
    if (!parsed.success) return reply.badRequest('Datos de importación inválidos');
    try {
      const result = await importTransactionsFromCSV(
        fastify.prisma,
        request.authUser!.id,
        parsed.data.accountId,
        parsed.data.csv,
      );
      return reply.send(result);
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });

  fastify.post('/transfers', async (request, reply) => {
    const parsed = createTransferSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    try {
      const result = await createTransfer(fastify.prisma, request.authUser!.id, parsed.data);
      await invalidateUserStats(fastify.cache, request.authUser!.id);
      emitToUser(fastify.io, request.authUser!.id, 'data:invalidate', { resource: 'accounts' });
      return reply.code(201).send({
        transferId: result.transferId,
        debit: toTransactionDTO(result.debit),
        credit: toTransactionDTO(result.credit),
      });
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      if (err instanceof TransferError) return reply.badRequest(err.message);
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
      await invalidateUserStats(fastify.cache, request.authUser!.id);
      emitToUser(fastify.io, request.authUser!.id, 'data:invalidate', { resource: 'transactions' });
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof NotFoundError) return reply.notFound(err.message);
      throw err;
    }
  });
};
