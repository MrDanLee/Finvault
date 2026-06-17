import { randomUUID } from 'node:crypto';
import type {
  BillingGateway,
  GatewayPaymentMethod,
  GatewaySubscription,
  GatewayWebhookEvent,
} from '../services/billing/gateway.js';

/**
 * Gateway de facturación falso en memoria para tests y smokes.
 *
 * Simula el comportamiento esencial de Stripe (customers, setup/payment intents,
 * suscripciones, idempotencia y webhooks) sin tocar la red, para poder verificar
 * toda la lógica de negocio de forma determinista.
 */
export interface FakeBilling extends BillingGateway {
  /** Construye un evento de webhook ya "verificado" (para simular Stripe). */
  makeEvent: (type: string, object: Record<string, unknown>) => GatewayWebhookEvent;
  /** Acceso a los datos internos para aserciones. */
  readonly state: {
    customers: Set<string>;
    paymentMethods: Map<string, GatewayPaymentMethod[]>;
    defaultPm: Map<string, string>;
    idempotency: Map<string, string>;
  };
}

export function createFakeBilling(): FakeBilling {
  // IDs globalmente únicos (como en Stripe), para no colisionar entre ejecuciones
  // de test que comparten la misma base de datos.
  const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;

  const customers = new Set<string>();
  const paymentMethods = new Map<string, GatewayPaymentMethod[]>();
  const defaultPm = new Map<string, string>();
  const idempotency = new Map<string, string>();

  return {
    state: { customers, paymentMethods, defaultPm, idempotency },

    createCustomer() {
      const cid = id('cus');
      customers.add(cid);
      paymentMethods.set(cid, []);
      return Promise.resolve({ id: cid });
    },

    createSetupIntent(customerId) {
      return Promise.resolve({
        id: id('seti'),
        clientSecret: `${id('seti')}_secret_${customerId}`,
      });
    },

    listPaymentMethods(customerId) {
      return Promise.resolve(paymentMethods.get(customerId) ?? []);
    },

    detachPaymentMethod(paymentMethodId) {
      for (const [cid, list] of paymentMethods) {
        paymentMethods.set(
          cid,
          list.filter((pm) => pm.id !== paymentMethodId),
        );
      }
      return Promise.resolve();
    },

    setDefaultPaymentMethod(customerId, paymentMethodId) {
      defaultPm.set(customerId, paymentMethodId);
      return Promise.resolve();
    },

    createPaymentIntent(input) {
      // Idempotencia: misma clave → mismo PaymentIntent.
      if (input.idempotencyKey && idempotency.has(input.idempotencyKey)) {
        const existing = idempotency.get(input.idempotencyKey)!;
        return Promise.resolve({
          id: existing,
          status: 'succeeded',
          clientSecret: `${existing}_secret`,
          amountCents: input.amountCents,
          currency: input.currency,
        });
      }
      const piId = id('pi');
      if (input.idempotencyKey) idempotency.set(input.idempotencyKey, piId);
      return Promise.resolve({
        id: piId,
        status: input.paymentMethodId ? 'succeeded' : 'requires_payment_method',
        clientSecret: `${piId}_secret`,
        amountCents: input.amountCents,
        currency: input.currency,
      });
    },

    createSubscription(input): Promise<GatewaySubscription> {
      const subId = id('sub');
      return Promise.resolve({
        id: subId,
        status: 'active',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        cancelAtPeriodEnd: false,
        priceId: input.priceId,
      });
    },

    cancelSubscription(subscriptionId, atPeriodEnd): Promise<GatewaySubscription> {
      return Promise.resolve({
        id: subscriptionId,
        status: atPeriodEnd ? 'active' : 'canceled',
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        cancelAtPeriodEnd: atPeriodEnd,
        priceId: null,
      });
    },

    createBillingPortalSession({ returnUrl }) {
      return Promise.resolve({ url: `https://billing.test/session?return=${returnUrl}` });
    },

    constructWebhookEvent(payload) {
      // En el fake, el payload ES el evento ya en JSON (firma "válida").
      return JSON.parse(payload.toString()) as GatewayWebhookEvent;
    },

    makeEvent(type, object) {
      return { id: id('evt'), type, data: { object } };
    },
  };
}
