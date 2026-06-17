import { Prisma, type PrismaClient } from '@prisma/client';
import { startOfMonth, endOfMonth } from '@finvault/shared';

/** Suma total de saldos de todas las cuentas activas del usuario. */
export async function totalBalance(prisma: PrismaClient, userId: string): Promise<number> {
  const agg = await prisma.account.aggregate({
    where: { userId, archived: false },
    _sum: { balanceCents: true },
  });
  return agg._sum.balanceCents ?? 0;
}

export interface PeriodSummary {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}

async function summaryForRange(
  prisma: PrismaClient,
  userId: string,
  start: Date,
  end: Date,
): Promise<PeriodSummary> {
  const grouped = await prisma.transaction.groupBy({
    by: ['type'],
    where: { userId, type: { in: ['INCOME', 'EXPENSE'] }, date: { gte: start, lte: end } },
    _sum: { amountCents: true },
  });
  const income = grouped.find((g) => g.type === 'INCOME')?._sum.amountCents ?? 0;
  const expense = grouped.find((g) => g.type === 'EXPENSE')?._sum.amountCents ?? 0;
  return { incomeCents: income, expenseCents: expense, netCents: income - expense };
}

export interface DashboardSummary {
  totalBalanceCents: number;
  thisMonth: PeriodSummary;
  lastMonth: PeriodSummary;
  /** Variación del gasto respecto al mes anterior, en %. */
  expenseChangePercent: number;
  /** Gasto medio diario del mes en curso. */
  dailyAvgExpenseCents: number;
}

export async function dashboardSummary(
  prisma: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<DashboardSummary> {
  const thisStart = startOfMonth(now);
  const thisEnd = endOfMonth(now);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastStart = startOfMonth(lastMonthDate);
  const lastEnd = endOfMonth(lastMonthDate);

  const [balance, thisMonth, lastMonth] = await Promise.all([
    totalBalance(prisma, userId),
    summaryForRange(prisma, userId, thisStart, thisEnd),
    summaryForRange(prisma, userId, lastStart, lastEnd),
  ]);

  const expenseChangePercent =
    lastMonth.expenseCents > 0
      ? Math.round(
          ((thisMonth.expenseCents - lastMonth.expenseCents) / lastMonth.expenseCents) * 100,
        )
      : 0;

  const dayOfMonth = now.getDate();
  const dailyAvgExpenseCents = Math.round(thisMonth.expenseCents / Math.max(dayOfMonth, 1));

  return {
    totalBalanceCents: balance,
    thisMonth,
    lastMonth,
    expenseChangePercent,
    dailyAvgExpenseCents,
  };
}

export interface CategorySlice {
  categoryId: string | null;
  categoryName: string;
  totalCents: number;
}

/** Gasto (o ingreso) agrupado por categoría en un rango. */
export async function categoryBreakdown(
  prisma: PrismaClient,
  userId: string,
  type: 'INCOME' | 'EXPENSE',
  start: Date,
  end: Date,
): Promise<CategorySlice[]> {
  const grouped = await prisma.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type, date: { gte: start, lte: end } },
    _sum: { amountCents: true },
    orderBy: { _sum: { amountCents: 'desc' } },
  });

  const categoryIds = grouped.map((g) => g.categoryId).filter((id): id is string => id !== null);
  const categories = await prisma.category.findMany({ where: { id: { in: categoryIds } } });
  const nameById = new Map(categories.map((c) => [c.id, c.name]));

  return grouped.map((g) => ({
    categoryId: g.categoryId,
    categoryName: g.categoryId ? (nameById.get(g.categoryId) ?? 'Desconocida') : 'Sin categoría',
    totalCents: g._sum.amountCents ?? 0,
  }));
}

export interface MonthlyPoint {
  month: string;
  incomeCents: number;
  expenseCents: number;
}

/** Tendencia mensual de ingresos y gastos de los últimos `months` meses. */
export async function monthlyTrend(
  prisma: PrismaClient,
  userId: string,
  months: number,
): Promise<MonthlyPoint[]> {
  const since = new Date();
  since.setMonth(since.getMonth() - (months - 1), 1);
  since.setHours(0, 0, 0, 0);

  const rows = await prisma.$queryRaw<
    { month: string; income: bigint; expense: bigint }[]
  >(Prisma.sql`
    SELECT to_char(date_trunc('month', "date"), 'YYYY-MM') AS month,
           COALESCE(SUM(CASE WHEN "type" = 'INCOME' THEN "amountCents" ELSE 0 END), 0) AS income,
           COALESCE(SUM(CASE WHEN "type" = 'EXPENSE' THEN "amountCents" ELSE 0 END), 0) AS expense
    FROM "transactions"
    WHERE "userId" = ${userId} AND "date" >= ${since}
    GROUP BY 1
    ORDER BY 1
  `);

  return rows.map((r) => ({
    month: r.month,
    incomeCents: Number(r.income),
    expenseCents: Number(r.expense),
  }));
}
