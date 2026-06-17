import type { PrismaClient } from '@prisma/client';

export interface BusinessMetrics {
  totalUsers: number;
  newUsersThisMonth: number;
  /** Usuarios con actividad (transacciones) en los últimos 30 días. */
  activeUsers30d: number;
  /** Retención simple: activos30d / total. */
  retentionRate: number;
  paidSubscriptions: number;
  /** Ingreso recurrente mensual estimado, en centavos (proxy por plan). */
  estimatedMrrCents: number;
  totalTransactions: number;
}

// Precio mensual aproximado por plan (en centavos) para estimar MRR.
const PLAN_MRR_CENTS: Record<string, number> = { PRO: 900, ENTERPRISE: 2900 };

/**
 * Calcula métricas de NEGOCIO (no técnicas): adopción, retención, MRR. Son las
 * que importan al producto, definidas y calculadas por nosotros. Todo con
 * consultas agregadas (sin traer filas a memoria).
 */
export async function businessMetrics(prisma: PrismaClient): Promise<BusinessMetrics> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [totalUsers, newUsersThisMonth, activeRows, paidSubs, totalTransactions] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: monthStart } } }),
      prisma.transaction.findMany({
        where: { createdAt: { gte: since30d } },
        distinct: ['userId'],
        select: { userId: true },
      }),
      prisma.subscription.groupBy({
        by: ['plan'],
        where: { status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] } },
        _count: { _all: true },
      }),
      prisma.transaction.count(),
    ]);

  const activeUsers30d = activeRows.length;
  const paidSubscriptions = paidSubs.reduce((sum, s) => sum + s._count._all, 0);
  const estimatedMrrCents = paidSubs.reduce(
    (sum, s) => sum + (PLAN_MRR_CENTS[s.plan] ?? 0) * s._count._all,
    0,
  );

  return {
    totalUsers,
    newUsersThisMonth,
    activeUsers30d,
    retentionRate: totalUsers > 0 ? Math.round((activeUsers30d / totalUsers) * 100) / 100 : 0,
    paidSubscriptions,
    estimatedMrrCents,
    totalTransactions,
  };
}
