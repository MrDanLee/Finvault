import type { FastifyBaseLogger } from 'fastify';
import type { PrismaClient, RecurrenceFrequency, RecurringTransaction } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import { createTransaction } from './transaction.service.js';
import type { CreateRecurringInput } from '../schemas/recurring.js';

/**
 * Calcula la siguiente fecha de ejecución según la frecuencia.
 * Función pura: fácil de testear sin reloj ni base de datos.
 */
export function advanceDate(date: Date, frequency: RecurrenceFrequency): Date {
  const next = new Date(date);
  switch (frequency) {
    case 'DAILY':
      next.setDate(next.getDate() + 1);
      break;
    case 'WEEKLY':
      next.setDate(next.getDate() + 7);
      break;
    case 'MONTHLY':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'YEARLY':
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

export function listRecurring(
  prisma: PrismaClient,
  userId: string,
): Promise<RecurringTransaction[]> {
  return prisma.recurringTransaction.findMany({
    where: { userId },
    orderBy: { nextRun: 'asc' },
  });
}

export async function createRecurring(
  prisma: PrismaClient,
  userId: string,
  input: CreateRecurringInput,
): Promise<RecurringTransaction> {
  const account = await prisma.account.findFirst({ where: { id: input.accountId, userId } });
  if (!account) {
    throw new NotFoundError('Cuenta no encontrada');
  }
  return prisma.recurringTransaction.create({
    data: {
      userId,
      accountId: input.accountId,
      categoryId: input.categoryId ?? null,
      type: input.type,
      amountCents: input.amountCents,
      description: input.description,
      frequency: input.frequency,
      nextRun: input.startDate,
    },
  });
}

export async function deleteRecurring(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  const rec = await prisma.recurringTransaction.findFirst({ where: { id, userId } });
  if (!rec) {
    throw new NotFoundError('Recurrencia no encontrada');
  }
  await prisma.recurringTransaction.delete({ where: { id } });
}

/**
 * Materializa todas las recurrencias vencidas: crea su transacción (con saldo
 * atómico), avanza `nextRun` y actualiza `lastRun`. Devuelve cuántas procesó.
 * Pensado para invocarse desde un scheduler (cron).
 */
export async function processDueRecurring(
  prisma: PrismaClient,
  log: FastifyBaseLogger,
  now = new Date(),
): Promise<number> {
  const due = await prisma.recurringTransaction.findMany({
    where: { active: true, nextRun: { lte: now } },
    take: 500,
  });

  let processed = 0;
  for (const rec of due) {
    try {
      await createTransaction(prisma, rec.userId, {
        accountId: rec.accountId,
        type: rec.type as 'INCOME' | 'EXPENSE',
        amountCents: rec.amountCents,
        description: rec.description,
        categoryId: rec.categoryId ?? undefined,
        date: rec.nextRun,
      });
      await prisma.recurringTransaction.update({
        where: { id: rec.id },
        data: { lastRun: rec.nextRun, nextRun: advanceDate(rec.nextRun, rec.frequency) },
      });
      processed += 1;
    } catch (err) {
      log.error({ err, recurringId: rec.id }, 'Error procesando recurrencia');
    }
  }
  return processed;
}
