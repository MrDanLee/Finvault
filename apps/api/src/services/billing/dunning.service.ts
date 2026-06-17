import type { FastifyInstance } from 'fastify';
import { notify } from '../../realtime/notifier.js';
import { buildSecurityAlertEmail } from '../mailer.js';

/**
 * Dunning = gestión del cobro de pagos fallidos.
 *
 * Cuando falla el cobro de una suscripción, avisamos al usuario (en la app y por
 * email) para que actualice su tarjeta. La degradación del plan la conduce el
 * propio Stripe vía los eventos `customer.subscription.updated` (PAST_DUE →
 * UNPAID → CANCELED), que ya sincronizamos.
 */
export async function handlePaymentFailed(
  app: FastifyInstance,
  stripeCustomerId: string,
): Promise<void> {
  const user = await app.prisma.user.findUnique({
    where: { stripeCustomerId },
    select: { id: true, email: true },
  });
  if (!user) return;

  await notify(app, user.id, {
    type: 'SECURITY',
    priority: 'HIGH',
    title: 'Pago fallido',
    message: 'No pudimos cobrar tu suscripción. Actualiza tu método de pago para no perder acceso.',
    link: '/billing',
  });

  await app.queues.email.enqueue({
    to: user.email,
    subject: 'Problema con tu pago en FinVault',
    html: buildSecurityAlertEmail(
      'No pudimos procesar tu pago',
      'Revisa tu método de pago en la sección de facturación para mantener tu suscripción activa. Reintentaremos el cobro automáticamente.',
    ),
  });
}

/** Notifica que el pago se recuperó tras un fallo. */
export async function handlePaymentRecovered(
  app: FastifyInstance,
  stripeCustomerId: string,
): Promise<void> {
  const user = await app.prisma.user.findUnique({
    where: { stripeCustomerId },
    select: { id: true },
  });
  if (!user) return;

  await notify(app, user.id, {
    type: 'SYSTEM',
    priority: 'NORMAL',
    title: 'Pago recibido',
    message: 'Tu suscripción está al día. ¡Gracias!',
    link: '/billing',
  });
}
