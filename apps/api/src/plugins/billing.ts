import fp from 'fastify-plugin';
import { createStripeGateway } from '../services/billing/stripe-gateway.js';
import type { BillingGateway } from '../services/billing/gateway.js';

/**
 * Decora la instancia con el gateway de facturación (`fastify.billing`).
 *
 * Si no hay `STRIPE_SECRET_KEY`, la facturación queda desactivada (`null`) y las
 * rutas devuelven 503: la app sigue funcionando sin pagos. En tests se inyecta
 * un gateway falso para verificar la lógica sin llamar a Stripe.
 */
export const billingPlugin = fp((fastify, _opts, done) => {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } = fastify.env;

  const billing: BillingGateway | null =
    STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET
      ? createStripeGateway(STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)
      : null;

  if (!billing) {
    fastify.log.warn('Stripe no configurado: la facturación está desactivada');
  }

  fastify.decorate('billing', billing);
  done();
});
