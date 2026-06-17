import fp from 'fastify-plugin';
import { eventBus } from './bus.js';
import { periodWindow } from '../services/budget.service.js';
import { notify } from '../realtime/notifier.js';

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

  eventBus.on('budget.exceeded', async ({ userId, spentCents, limitCents }) => {
    log.warn({ userId, spentCents, limitCents }, 'Presupuesto excedido');
    await notify(fastify, userId, {
      type: 'BUDGET_ALERT',
      priority: 'HIGH',
      title: 'Presupuesto excedido',
      message: 'Has superado el límite de un presupuesto este periodo.',
      link: '/budgets',
    });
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
