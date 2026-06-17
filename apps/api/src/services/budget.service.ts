import type { Budget, BudgetPeriod, PrismaClient } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import type { CreateBudgetInput, UpdateBudgetInput } from '../schemas/budget.js';

/** Ventana temporal [start, end] del periodo actual de un presupuesto. */
export function periodWindow(period: BudgetPeriod, now = new Date()): { start: Date; end: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === 'YEARLY') {
    return { start: new Date(y, 0, 1), end: new Date(y, 11, 31, 23, 59, 59, 999) };
  }
  if (period === 'WEEKLY') {
    const day = now.getDay(); // 0=domingo
    const diffToMonday = (day + 6) % 7;
    const start = new Date(y, m, now.getDate() - diffToMonday);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }
  // MONTHLY
  return { start: new Date(y, m, 1), end: new Date(y, m + 1, 0, 23, 59, 59, 999) };
}

export interface BudgetStatus {
  id: string;
  categoryId: string;
  limitCents: number;
  period: BudgetPeriod;
  spentCents: number;
  remainingCents: number;
  /** Porcentaje gastado (0–100+). */
  percent: number;
}

async function spentInPeriod(
  prisma: PrismaClient,
  userId: string,
  categoryId: string,
  period: BudgetPeriod,
  now: Date,
): Promise<number> {
  const { start, end } = periodWindow(period, now);
  const agg = await prisma.transaction.aggregate({
    where: { userId, categoryId, type: 'EXPENSE', date: { gte: start, lte: end } },
    _sum: { amountCents: true },
  });
  return agg._sum.amountCents ?? 0;
}

export function toBudgetStatus(budget: Budget, spentCents: number): BudgetStatus {
  return {
    id: budget.id,
    categoryId: budget.categoryId,
    limitCents: budget.limitCents,
    period: budget.period,
    spentCents,
    remainingCents: budget.limitCents - spentCents,
    percent: budget.limitCents > 0 ? Math.round((spentCents / budget.limitCents) * 100) : 0,
  };
}

export async function listBudgetsWithStatus(
  prisma: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<BudgetStatus[]> {
  const budgets = await prisma.budget.findMany({ where: { userId } });
  return Promise.all(
    budgets.map(async (b) =>
      toBudgetStatus(b, await spentInPeriod(prisma, userId, b.categoryId, b.period, now)),
    ),
  );
}

export async function createBudget(
  prisma: PrismaClient,
  userId: string,
  input: CreateBudgetInput,
): Promise<Budget> {
  return prisma.budget.create({
    data: {
      userId,
      categoryId: input.categoryId,
      limitCents: input.limitCents,
      period: input.period,
      startDate: input.startDate,
    },
  });
}

export async function updateBudget(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateBudgetInput,
): Promise<Budget> {
  const budget = await prisma.budget.findFirst({ where: { id, userId } });
  if (!budget) throw new NotFoundError('Presupuesto no encontrado');
  return prisma.budget.update({
    where: { id },
    data: {
      ...(input.limitCents !== undefined ? { limitCents: input.limitCents } : {}),
      ...(input.period !== undefined ? { period: input.period } : {}),
    },
  });
}

export async function deleteBudget(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  const budget = await prisma.budget.findFirst({ where: { id, userId } });
  if (!budget) throw new NotFoundError('Presupuesto no encontrado');
  await prisma.budget.delete({ where: { id } });
}
