import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { formatMoney } from '@finvault/shared';
import type { Env } from '../config/env.js';
import { createJobQueue, type JobQueue } from './factory.js';
import { buildWeeklySummaryEmail } from '../services/mailer.js';
import type { EmailQueue } from './email.queue.js';

export const REPORTS_QUEUE = 'reports';

/**
 * Trabajos de la cola de reportes:
 * - `dispatch`: se ejecuta periódicamente y crea un trabajo por cada usuario
 *   (patrón fan-out). Así un único job programado escala a miles de usuarios.
 * - `weekly-summary`: calcula el resumen semanal de un usuario y encola su email.
 */
export type ReportJob =
  | { kind: 'dispatch' }
  | { kind: 'weekly-summary'; userId: string; email: string };

export interface ReportsDeps {
  prisma: PrismaClient;
  email: EmailQueue;
}

export type ReportsQueue = JobQueue<ReportJob>;

/** Cron semanal: lunes a las 9:00. */
export const WEEKLY_REPORT_CRON = '0 9 * * 1';

async function buildWeeklySummary(prisma: PrismaClient, userId: string): Promise<ReportTotals> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [income, expense] = await Promise.all([
    prisma.transaction.aggregate({
      where: { userId, type: 'INCOME', date: { gte: since } },
      _sum: { amountCents: true },
    }),
    prisma.transaction.aggregate({
      where: { userId, type: 'EXPENSE', date: { gte: since } },
      _sum: { amountCents: true },
    }),
  ]);
  const incomeCents = income._sum.amountCents ?? 0;
  const expenseCents = expense._sum.amountCents ?? 0;
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents };
}

interface ReportTotals {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}

export function createReportsQueue(
  env: Env,
  log: FastifyBaseLogger,
  deps: ReportsDeps,
): ReportsQueue {
  const queue = createJobQueue<ReportJob>(
    REPORTS_QUEUE,
    async (job) => {
      if (job.kind === 'dispatch') {
        const users = await deps.prisma.user.findMany({ select: { id: true, email: true } });
        for (const u of users) {
          await queue.enqueue({ kind: 'weekly-summary', userId: u.id, email: u.email });
        }
        log.info({ users: users.length }, 'Reportes semanales encolados');
        return;
      }

      const totals = await buildWeeklySummary(deps.prisma, job.userId);
      await deps.email.enqueue({
        to: job.email,
        subject: 'Tu resumen semanal de FinVault',
        html: buildWeeklySummaryEmail({
          incomeLabel: formatMoney(totals.incomeCents, 'USD', 'es-ES'),
          expenseLabel: formatMoney(totals.expenseCents, 'USD', 'es-ES'),
          netLabel: formatMoney(totals.netCents, 'USD', 'es-ES'),
        }),
      });
    },
    env,
    log,
  );

  return queue;
}
