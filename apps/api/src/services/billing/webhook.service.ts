import type { FastifyInstance } from 'fastify';
import type { GatewaySubscription, GatewayWebhookEvent } from './gateway.js';
import { updatePaymentStatusByIntent, mapPaymentStatus } from './payment.service.js';
import { upsertSubscription } from './subscription.service.js';
import { handlePaymentFailed, handlePaymentRecovered } from './dunning.service.js';

/** Lee un campo string de un objeto Stripe sin perder el tipado en `unknown`. */
function str(obj: Record<string, unknown>, key: string): string | null {
  const v = obj[key];
  return typeof v === 'string' ? v : null;
}

/** Reconstruye una GatewaySubscription a partir del objeto crudo de Stripe. */
function parseSubscriptionObject(obj: Record<string, unknown>): GatewaySubscription | null {
  const id = str(obj, 'id');
  const status = str(obj, 'status');
  if (!id || !status) return null;

  const periodEnd = typeof obj.current_period_end === 'number' ? obj.current_period_end : null;
  const items = obj.items as { data?: { price?: { id?: string } }[] } | undefined;
  return {
    id,
    status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancelAtPeriodEnd: obj.cancel_at_period_end === true,
    priceId: items?.data?.[0]?.price?.id ?? null,
  };
}

/**
 * Procesa un evento de webhook de Stripe ya verificado. Es idempotente:
 * registra el id del evento y, si ya se procesó, no hace nada (Stripe puede
 * reenviar el mismo evento).
 *
 * Devuelve `true` si lo procesó, `false` si era un duplicado.
 */
export async function handleWebhookEvent(
  app: FastifyInstance,
  event: GatewayWebhookEvent,
): Promise<boolean> {
  const { prisma, env } = app;

  // Idempotencia: intenta registrar el evento; si ya existe, es un duplicado.
  try {
    await prisma.processedWebhookEvent.create({ data: { id: event.id, type: event.type } });
  } catch {
    return false;
  }

  const obj = event.data.object;

  switch (event.type) {
    case 'payment_intent.succeeded':
    case 'payment_intent.processing':
    case 'payment_intent.payment_failed':
    case 'payment_intent.canceled': {
      const id = str(obj, 'id');
      const status = str(obj, 'status');
      if (id && status) {
        await updatePaymentStatusByIntent(prisma, id, mapPaymentStatus(status));
      }
      break;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const parsed = parseSubscriptionObject(obj);
      const customerId = str(obj, 'customer');
      if (parsed && customerId) {
        const user = await prisma.user.findUnique({ where: { stripeCustomerId: customerId } });
        if (user) await upsertSubscription(prisma, env, user.id, parsed);
      }
      break;
    }

    case 'invoice.payment_failed': {
      // Dunning: avisamos al usuario para que actualice su tarjeta.
      const customerId = str(obj, 'customer');
      if (customerId) await handlePaymentFailed(app, customerId);
      break;
    }

    case 'invoice.payment_succeeded': {
      const customerId = str(obj, 'customer');
      if (customerId) await handlePaymentRecovered(app, customerId);
      break;
    }

    default:
      // Eventos no manejados se ignoran de forma segura (ya quedan registrados).
      break;
  }

  return true;
}
