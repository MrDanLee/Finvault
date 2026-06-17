/**
 * Abstracción del proveedor de pagos.
 *
 * Toda la app habla con ESTA interfaz, nunca directamente con Stripe. Si mañana
 * cambiamos a otro proveedor (Adyen, Braintree…), solo reescribimos la
 * implementación (`stripe-gateway.ts`); el resto del código no se entera.
 *
 * Además, en los tests inyectamos un gateway falso para verificar la lógica de
 * negocio (sincronización, idempotencia, estados) sin llamar a Stripe.
 */

export interface GatewayCustomer {
  id: string;
}

export interface GatewaySetupIntent {
  id: string;
  clientSecret: string;
}

export interface GatewayPaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface GatewayPaymentIntent {
  id: string;
  status: string;
  clientSecret: string | null;
  amountCents: number;
  currency: string;
}

export interface GatewaySubscription {
  id: string;
  status: string;
  /** Fin del periodo de facturación actual (ISO) o null. */
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  priceId: string | null;
}

/** Evento de webhook ya verificado (firma comprobada). */
export interface GatewayWebhookEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
}

export interface BillingGateway {
  createCustomer(input: { email: string; name?: string | null }): Promise<GatewayCustomer>;

  createSetupIntent(customerId: string): Promise<GatewaySetupIntent>;
  listPaymentMethods(customerId: string): Promise<GatewayPaymentMethod[]>;
  detachPaymentMethod(paymentMethodId: string): Promise<void>;
  setDefaultPaymentMethod(customerId: string, paymentMethodId: string): Promise<void>;

  createPaymentIntent(input: {
    customerId: string;
    amountCents: number;
    currency: string;
    description?: string;
    paymentMethodId?: string;
    idempotencyKey?: string;
  }): Promise<GatewayPaymentIntent>;

  createSubscription(input: {
    customerId: string;
    priceId: string;
    idempotencyKey?: string;
  }): Promise<GatewaySubscription>;
  cancelSubscription(subscriptionId: string, atPeriodEnd: boolean): Promise<GatewaySubscription>;

  createBillingPortalSession(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;

  /** Verifica la firma del webhook y devuelve el evento, o lanza si es inválida. */
  constructWebhookEvent(payload: Buffer | string, signature: string): GatewayWebhookEvent;
}
