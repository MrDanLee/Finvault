import { Prisma, type PrismaClient, type Transaction, type TransactionType } from '@prisma/client';
import type { Transaction as TransactionDTO } from '@finvault/shared';
import { NotFoundError } from './account.service.js';
import { suggestCategoryId } from './categorization.service.js';
import type { CreateTransactionInput, UpdateTransactionInput } from '../schemas/transaction.js';

/**
 * Efecto de una transacción sobre el saldo de su cuenta, en centavos.
 * INCOME suma, EXPENSE resta. (Las transferencias se manejan aparte.)
 */
export function balanceDelta(type: TransactionType, amountCents: number): number {
  if (type === 'INCOME') return amountCents;
  if (type === 'EXPENSE') return -amountCents;
  return 0;
}

export function toTransactionDTO(tx: Transaction): TransactionDTO {
  return {
    id: tx.id,
    userId: tx.userId,
    accountId: tx.accountId,
    categoryId: tx.categoryId,
    type: tx.type,
    amountCents: tx.amountCents,
    currency: tx.currency,
    description: tx.description,
    notes: tx.notes,
    date: tx.date.toISOString(),
    transferId: tx.transferId,
    createdAt: tx.createdAt.toISOString(),
  };
}

export async function getTransaction(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<Transaction> {
  const tx = await prisma.transaction.findFirst({ where: { id, userId } });
  if (!tx) {
    throw new NotFoundError('Transacción no encontrada');
  }
  return tx;
}

/**
 * Crea una transacción y actualiza el saldo de la cuenta de forma ATÓMICA:
 * o se hacen ambas cosas, o ninguna (transacción de base de datos).
 */
export async function createTransaction(
  prisma: PrismaClient,
  userId: string,
  input: CreateTransactionInput,
): Promise<Transaction> {
  // Si no se indica categoría, intentamos deducirla por la descripción.
  const categoryId =
    input.categoryId ?? (await suggestCategoryId(prisma, userId, input.description));

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({
      where: { id: input.accountId, userId },
    });
    if (!account) {
      throw new NotFoundError('Cuenta no encontrada');
    }

    const created = await tx.transaction.create({
      data: {
        userId,
        accountId: input.accountId,
        categoryId,
        type: input.type,
        amountCents: input.amountCents,
        currency: account.currency,
        description: input.description,
        notes: input.notes ?? null,
        date: input.date,
      },
    });

    await tx.account.update({
      where: { id: account.id },
      data: { balanceCents: { increment: balanceDelta(input.type, input.amountCents) } },
    });

    return created;
  });
}

/**
 * Actualiza una transacción recalculando el saldo: revierte el efecto anterior
 * y aplica el nuevo, todo dentro de una transacción de base de datos.
 */
export async function updateTransaction(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateTransactionInput,
): Promise<Transaction> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundError('Transacción no encontrada');
    }

    const newType = input.type ?? existing.type;
    const newAmount = input.amountCents ?? existing.amountCents;

    const oldDelta = balanceDelta(existing.type, existing.amountCents);
    const newDelta = balanceDelta(newType, newAmount);
    const adjustment = newDelta - oldDelta;

    if (adjustment !== 0) {
      await tx.account.update({
        where: { id: existing.accountId },
        data: { balanceCents: { increment: adjustment } },
      });
    }

    const data: Prisma.TransactionUpdateInput = {
      type: newType,
      amountCents: newAmount,
    };
    if (input.description !== undefined) data.description = input.description;
    if (input.notes !== undefined) data.notes = input.notes;
    if (input.date !== undefined) data.date = input.date;
    if (input.categoryId !== undefined) {
      data.category = input.categoryId
        ? { connect: { id: input.categoryId } }
        : { disconnect: true };
    }

    return tx.transaction.update({ where: { id }, data });
  });
}

/** Elimina una transacción revirtiendo su efecto en el saldo (atómico). */
export async function deleteTransaction(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.transaction.findFirst({ where: { id, userId } });
    if (!existing) {
      throw new NotFoundError('Transacción no encontrada');
    }
    await tx.account.update({
      where: { id: existing.accountId },
      data: { balanceCents: { increment: -balanceDelta(existing.type, existing.amountCents) } },
    });
    await tx.transaction.delete({ where: { id } });
  });
}

export function listTransactionsByUser(
  prisma: PrismaClient,
  userId: string,
  take = 50,
): Promise<Transaction[]> {
  return prisma.transaction.findMany({
    where: { userId },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take,
  });
}

export interface TransactionFilters {
  accountId?: string | undefined;
  categoryId?: string | undefined;
  type?: TransactionType | undefined;
  dateFrom?: Date | undefined;
  dateTo?: Date | undefined;
  minAmount?: number | undefined;
  maxAmount?: number | undefined;
  search?: string | undefined;
}

/** Construye el `where` de Prisma a partir de los filtros del usuario. */
export function buildTransactionWhere(
  userId: string,
  f: TransactionFilters,
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { userId };
  if (f.accountId) where.accountId = f.accountId;
  if (f.categoryId) where.categoryId = f.categoryId;
  if (f.type) where.type = f.type;
  if (f.dateFrom || f.dateTo) {
    where.date = {
      ...(f.dateFrom ? { gte: f.dateFrom } : {}),
      ...(f.dateTo ? { lte: f.dateTo } : {}),
    };
  }
  if (f.minAmount !== undefined || f.maxAmount !== undefined) {
    where.amountCents = {
      ...(f.minAmount !== undefined ? { gte: f.minAmount } : {}),
      ...(f.maxAmount !== undefined ? { lte: f.maxAmount } : {}),
    };
  }
  if (f.search) {
    where.OR = [
      { description: { contains: f.search, mode: 'insensitive' } },
      { notes: { contains: f.search, mode: 'insensitive' } },
    ];
  }
  return where;
}

/** Codifica el cursor keyset (fecha + id) como string opaco para el cliente. */
function encodeCursor(tx: Pick<Transaction, 'date' | 'id'>): string {
  return Buffer.from(`${tx.date.toISOString()}|${tx.id}`).toString('base64url');
}

function decodeCursor(cursor: string): { date: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
    if (!iso || !id) return null;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : { date, id };
  } catch {
    return null;
  }
}

/**
 * Lista transacciones con filtros y paginación por cursor (keyset / seek method).
 *
 * En vez de OFFSET (que recorre y descarta N filas, lento al avanzar), usamos la
 * comparación compuesta `(date, id) < (cursorDate, cursorId)`. Apoyado en el
 * índice `(userId, date, id)`, es igual de rápido en la página 1 que en la
 * 10.000. El cursor es opaco (base64 de fecha+id).
 */
export async function queryTransactions(
  prisma: PrismaClient,
  userId: string,
  filters: TransactionFilters,
  limit: number,
  cursor?: string,
): Promise<{ items: Transaction[]; nextCursor: string | null }> {
  const base = buildTransactionWhere(userId, filters);
  const decoded = cursor ? decodeCursor(cursor) : null;
  const where: Prisma.TransactionWhereInput = decoded
    ? {
        AND: [
          base,
          {
            OR: [{ date: { lt: decoded.date } }, { date: decoded.date, id: { lt: decoded.id } }],
          },
        ],
      }
    : base;

  const rows = await prisma.transaction.findMany({
    where,
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  const nextCursor = hasMore && last ? encodeCursor(last) : null;
  return { items, nextCursor };
}

/**
 * Búsqueda full-text sobre descripción y notas usando el índice GIN de
 * PostgreSQL (columna generada `search_vector`). Ordena por relevancia
 * (`ts_rank`). Mucho más potente y rápido que un LIKE con comodines.
 */
export async function fullTextSearch(
  prisma: PrismaClient,
  userId: string,
  query: string,
  limit: number,
): Promise<Transaction[]> {
  const ranked = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id
    FROM "transactions"
    WHERE "userId" = ${userId}
      AND "search_vector" @@ plainto_tsquery('simple', ${query})
    ORDER BY ts_rank("search_vector", plainto_tsquery('simple', ${query})) DESC
    LIMIT ${limit}
  `);

  const ids = ranked.map((r) => r.id);
  if (ids.length === 0) return [];

  const rows = await prisma.transaction.findMany({ where: { id: { in: ids } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((tx): tx is Transaction => tx !== undefined);
}
