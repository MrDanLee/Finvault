import Stripe from 'stripe';
import type {
  BillingGateway,
  GatewayPaymentIntent,
  GatewaySubscription,
  GatewayWebhookEvent,
} from './gateway.js';

function toPaymentIntent(pi: Stripe.PaymentIntent): GatewayPaymentIntent {
  return {
    id: pi.id,
    status: pi.status,
    clientSecret: pi.client_secret,
    amountCents: pi.amount,
    currency: pi.currency,
  };
}

function toSubscription(sub: Stripe.Subscription): GatewaySubscription {
  const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end;
  return {
    id: sub.id,
    status: sub.status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    priceId: sub.items.data[0]?.price.id ?? null,
  };
}

/** Implementación del gateway de facturación sobre Stripe. */
export function createStripeGateway(secretKey: string, webhookSecret: string): BillingGateway {
  const stripe = new Stripe(secretKey);

  return {
    async createCustomer({ email, name }) {
      const customer = await stripe.customers.create({
        email,
        ...(name ? { name } : {}),
      });
      return { id: customer.id };
    },

    async createSetupIntent(customerId) {
      const intent = await stripe.setupIntents.create({ customer: customerId });
      return { id: intent.id, clientSecret: intent.client_secret ?? '' };
    },

    async listPaymentMethods(customerId) {
      const list = await stripe.paymentMethods.list({ customer: customerId, type: 'card' });
      return list.data.map((pm) => ({
        id: pm.id,
        brand: pm.card?.brand ?? 'unknown',
        last4: pm.card?.last4 ?? '0000',
        expMonth: pm.card?.exp_month ?? 0,
        expYear: pm.card?.exp_year ?? 0,
      }));
    },

    async detachPaymentMethod(paymentMethodId) {
      await stripe.paymentMethods.detach(paymentMethodId);
    },

    async setDefaultPaymentMethod(customerId, paymentMethodId) {
      await stripe.customers.update(customerId, {
        invoice_settings: { default_payment_method: paymentMethodId },
      });
    },

    async createPaymentIntent(input) {
      const pi = await stripe.paymentIntents.create(
        {
          customer: input.customerId,
          amount: input.amountCents,
          currency: input.currency,
          automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
          ...(input.description ? { description: input.description } : {}),
          ...(input.paymentMethodId
            ? { payment_method: input.paymentMethodId, confirm: true }
            : {}),
        },
        input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
      );
      return toPaymentIntent(pi);
    },

    async createSubscription(input) {
      const sub = await stripe.subscriptions.create(
        {
          customer: input.customerId,
          items: [{ price: input.priceId }],
          payment_behavior: 'default_incomplete',
          expand: ['latest_invoice.payment_intent'],
        },
        input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
      );
      return toSubscription(sub);
    },

    async cancelSubscription(subscriptionId, atPeriodEnd) {
      const sub = atPeriodEnd
        ? await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true })
        : await stripe.subscriptions.cancel(subscriptionId);
      return toSubscription(sub);
    },

    async createBillingPortalSession({ customerId, returnUrl }) {
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      return { url: session.url };
    },

    constructWebhookEvent(payload, signature): GatewayWebhookEvent {
      const event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
      return {
        id: event.id,
        type: event.type,
        data: { object: event.data.object as unknown as Record<string, unknown> },
      };
    },
  };
}
