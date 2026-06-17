import fp from 'fastify-plugin';
import { createStripeGateway } from '../services/billing/stripe-gateway.js';
import type { BillingGateway } from '../services/billing/gateway.js';

export interface BillingPluginOptions {
  /** Gateway inyectado (usado en tests con un fake). */
  gateway?: BillingGateway | null;
}

/**
 * Decora la instancia con el gateway de facturación (`fastify.billing`).
 *
 * - Si se inyecta un `gateway` (tests), se usa ese.
 * - Si hay `STRIPE_SECRET_KEY`, se crea el gateway real de Stripe.
 * - Si no, la facturación queda desactivada (`null`) y las rutas devuelven 503.
 */
export const billingPlugin = fp<BillingPluginOptions>((fastify, opts, done) => {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } = fastify.env;

  let billing: BillingGateway | null;
  if (opts.gateway !== undefined) {
    billing = opts.gateway;
  } else if (STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET) {
    billing = createStripeGateway(STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET);
  } else {
    billing = null;
  }

  if (!billing) {
    fastify.log.warn('Stripe no configurado: la facturación está desactivada');
  }

  fastify.decorate('billing', billing);
  done();
});
