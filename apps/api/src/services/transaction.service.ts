import type { Prisma, PrismaClient, Transaction, TransactionType } from '@prisma/client';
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
