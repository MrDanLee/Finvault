import fp from 'fastify-plugin';
import { eventBus } from './bus.js';
import { periodWindow } from '../services/budget.service.js';
import { notify } from '../realtime/notifier.js';
import { emitToUser } from '../realtime/emit.js';
import { buildSecurityAlertEmail } from '../services/mailer.js';
import { ruleFires, alertMessage } from '../services/alert.service.js';
import { invalidateUserStats } from '../cache/keys.js';

/**
 * Suscriptores a los eventos internos. Aquí vive la lógica que reacciona a lo
 * que ocurre en el sistema sin acoplar los módulos que lo originan.
 *
 * - transaction.created → si hay un presupuesto para la categoría y se ha
 *   superado, emite `budget.exceeded` y crea una notificación.
 * - budget.exceeded / goal.reached → registran y notifican.
 */
export const eventSubscribersPlugin = fp((fastify, _opts, done) => {
  const { prisma, log } = fastify;

  eventBus.on('transaction.created', async ({ userId, categoryId, type }) => {
    if (type !== 'EXPENSE' || !categoryId) return;

    const budget = await prisma.budget.findFirst({ where: { userId, categoryId } });
    if (!budget) return;

    const { start, end } = periodWindow(budget.period);
    const agg = await prisma.transaction.aggregate({
      where: { userId, categoryId, type: 'EXPENSE', date: { gte: start, lte: end } },
      _sum: { amountCents: true },
    });
    const spent = agg._sum.amountCents ?? 0;

    if (spent > budget.limitCents) {
      eventBus.emit('budget.exceeded', {
        userId,
        budgetId: budget.id,
        categoryId,
        spentCents: spent,
        limitCents: budget.limitCents,
      });
    }
  });

  // Notifica al cliente que sus datos derivados cambiaron, para que el dashboard
  // y las listas abiertas en otras pestañas se refresquen solos en tiempo real.
  // Además invalida la caché de estadísticas de ese usuario (los números
  // cacheados han quedado obsoletos al crear la transacción).
  eventBus.on('transaction.created', ({ userId }) => {
    emitToUser(fastify.io, userId, 'data:invalidate', { resource: 'transactions' });
    emitToUser(fastify.io, userId, 'data:invalidate', { resource: 'accounts' });
    void invalidateUserStats(fastify.cache, userId);
  });

  // Evaluación de las alertas que el propio usuario ha configurado.
  eventBus.on('transaction.created', async ({ userId, accountId, type, amountCents }) => {
    const rules = await prisma.alertRule.findMany({ where: { userId, enabled: true } });
    if (rules.length === 0) return;

    const account = await prisma.account.findUnique({ where: { id: accountId } });
    const ctx = {
      type,
      amountCents,
      accountBalanceCents: account?.balanceCents ?? 0,
    };

    for (const rule of rules) {
      if (!ruleFires(rule, ctx)) continue;
      const message = alertMessage(rule);

      if (rule.channels.includes('PUSH')) {
        await notify(fastify, userId, {
          type: 'SYSTEM',
          priority: 'HIGH',
          title: 'Alerta activada',
          message,
        });
      }
      if (rule.channels.includes('EMAIL')) {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { email: true },
        });
        if (user) {
          await fastify.queues.email.enqueue({
            to: user.email,
            subject: 'Alerta de FinVault',
            html: buildSecurityAlertEmail('Alerta activada', message),
          });
        }
      }
    }
  });

  eventBus.on('budget.exceeded', async ({ userId, spentCents, limitCents }) => {
    log.warn({ userId, spentCents, limitCents }, 'Presupuesto excedido');
    await notify(fastify, userId, {
      type: 'BUDGET_ALERT',
      priority: 'HIGH',
      title: 'Presupuesto excedido',
      message: 'Has superado el límite de un presupuesto este periodo.',
      link: '/budgets',
    });
    // Además del aviso en la app, enviamos un email (en cola, sin bloquear).
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user) {
      await fastify.queues.email.enqueue({
        to: user.email,
        subject: 'Has superado un presupuesto',
        html: buildSecurityAlertEmail(
          'Presupuesto excedido',
          'Has superado el límite de uno de tus presupuestos este periodo. Revisa tus gastos en la app.',
        ),
      });
    }
  });

  eventBus.on('goal.reached', async ({ userId, name }) => {
    await notify(fastify, userId, {
      type: 'GOAL_REACHED',
      title: '¡Meta alcanzada! 🎉',
      message: `Has alcanzado tu meta "${name}".`,
      link: '/goals',
    });
  });

  done();
});
