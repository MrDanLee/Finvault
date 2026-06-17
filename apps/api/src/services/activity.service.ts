import type { PrismaClient } from '@prisma/client';

export type ActivityKind = 'transaction' | 'notification' | 'security';

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  icon: string;
  title: string;
  description: string;
  timestamp: string;
  link: string | null;
}

/**
 * Construye un "timeline" unificado de la actividad del usuario combinando varias
 * fuentes (transacciones, notificaciones y eventos de seguridad/auditoría),
 * ordenado del más reciente al más antiguo.
 *
 * Pedimos `limit` de cada fuente y luego recortamos el conjunto fusionado: así
 * el resultado final siempre tiene los N eventos más recientes globales.
 */
export async function getActivityFeed(
  prisma: PrismaClient,
  userId: string,
  limit: number,
): Promise<ActivityEntry[]> {
  const [transactions, notifications, audits] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
  ]);

  const entries: ActivityEntry[] = [
    ...transactions.map((t) => ({
      id: `tx_${t.id}`,
      kind: 'transaction' as const,
      icon: t.type === 'INCOME' ? '💰' : t.type === 'EXPENSE' ? '💸' : '🔄',
      title: t.description,
      description: `${t.type === 'INCOME' ? '+' : '-'}${(t.amountCents / 100).toFixed(2)} ${t.currency}`,
      timestamp: t.createdAt.toISOString(),
      link: '/transactions',
    })),
    ...notifications.map((n) => ({
      id: `nt_${n.id}`,
      kind: 'notification' as const,
      icon: '🔔',
      title: n.title,
      description: n.message,
      timestamp: n.createdAt.toISOString(),
      link: n.link,
    })),
    ...audits.map((a) => ({
      id: `au_${a.id}`,
      kind: 'security' as const,
      icon: '🔐',
      title: a.action,
      description: 'Evento de seguridad',
      timestamp: a.createdAt.toISOString(),
      link: null,
    })),
  ];

  entries.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  return entries.slice(0, limit);
}
