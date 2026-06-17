import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';
import { createFakeBilling, type FakeBilling } from '../test/fake-billing.js';

let app: FastifyInstance;
let billing: FakeBilling;
let token: string;
let customerId: string;

beforeAll(async () => {
  billing = createFakeBilling();
  app = await buildApp(TEST_ENV, { billing });
  await app.ready();
  const email = `bill_${randomUUID()}@finvault.test`;
  await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password: 'Segura123' },
  });
  const login = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password: 'Segura123' },
  });
  token = login.json<{ accessToken: string }>().accessToken;
  const cust = await app.inject({
    method: 'POST',
    url: '/billing/customer',
    headers: auth(),
  });
  customerId = cust.json<{ customerId: string }>().customerId;
});

afterAll(async () => {
  await app.close();
});

function auth() {
  return { authorization: `Bearer ${token}` };
}
const webhookHeaders = { 'stripe-signature': 'sig', 'content-type': 'application/json' };

describe('clientes y métodos de pago', () => {
  it('crea un Customer en Stripe', () => {
    expect(customerId).toMatch(/^cus_/);
  });

  it('crea un SetupIntent', async () => {
    const res = await app.inject({ method: 'POST', url: '/billing/setup-intent', headers: auth() });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ clientSecret: string }>().clientSecret).toContain('seti_');
  });

  it('sincroniza y elimina métodos de pago', async () => {
    const pmId = `pm_${randomUUID()}`;
    billing.state.paymentMethods.set(customerId, [
      { id: pmId, brand: 'visa', last4: '4242', expMonth: 12, expYear: 2030 },
    ]);
    const list = await app.inject({
      method: 'GET',
      url: '/billing/payment-methods',
      headers: auth(),
    });
    expect(list.json<{ paymentMethods: { id: string }[] }>().paymentMethods).toHaveLength(1);

    const del = await app.inject({
      method: 'DELETE',
      url: `/billing/payment-methods/${pmId}`,
      headers: auth(),
    });
    expect(del.statusCode).toBe(204);
  });
});

describe('pagos e idempotencia', () => {
  it('crea un pago', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/billing/payments',
      headers: auth(),
      payload: { amountCents: 4999, description: 'Test', paymentMethodId: 'pm_x' },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json<{ payment: { status: string } }>().payment.status).toBe('SUCCEEDED');
  });

  it('la misma Idempotency-Key no cobra dos veces', async () => {
    const key = `idem_${randomUUID()}`;
    const headers = { ...auth(), 'idempotency-key': key };
    const payload = { amountCents: 1000, paymentMethodId: 'pm_y' };
    const a = await app.inject({ method: 'POST', url: '/billing/payments', headers, payload });
    const b = await app.inject({ method: 'POST', url: '/billing/payments', headers, payload });
    const idA = a.json<{ payment: { id: string } }>().payment.id;
    const idB = b.json<{ payment: { id: string } }>().payment.id;
    expect(idA).toBe(idB);
  });
});

describe('suscripciones y feature flags', () => {
  it('plan inicial es FREE sin analítica avanzada', async () => {
    const res = await app.inject({ method: 'GET', url: '/billing/features', headers: auth() });
    const body = res.json<{ plan: string; features: { advancedAnalytics: boolean } }>();
    expect(body.plan).toBe('FREE');
    expect(body.features.advancedAnalytics).toBe(false);
  });

  it('una función premium está bloqueada para FREE (403)', async () => {
    const res = await app.inject({ method: 'GET', url: '/stats/forecast', headers: auth() });
    expect(res.statusCode).toBe(403);
  });

  it('suscribe a PRO y desbloquea la función premium', async () => {
    const sub = await app.inject({
      method: 'POST',
      url: '/billing/subscription',
      headers: auth(),
      payload: { plan: 'PRO' },
    });
    expect(sub.statusCode).toBe(201);
    expect(sub.json<{ subscription: { plan: string } }>().subscription.plan).toBe('PRO');

    const forecast = await app.inject({ method: 'GET', url: '/stats/forecast', headers: auth() });
    expect(forecast.statusCode).toBe(200);
  });

  it('cancela la suscripción al final del periodo', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/billing/subscription',
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    expect(
      res.json<{ subscription: { cancelAtPeriodEnd: boolean } }>().subscription.cancelAtPeriodEnd,
    ).toBe(true);
  });
});

describe('webhooks', () => {
  it('actualiza el estado de un pago y es idempotente', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/billing/payments',
      headers: auth(),
      payload: { amountCents: 2000 },
    });
    const intentId = created.json<{ payment: { id: string } }>().payment.id;

    const evt = billing.makeEvent('payment_intent.succeeded', {
      id: intentId,
      status: 'succeeded',
    });
    const r1 = await app.inject({
      method: 'POST',
      url: '/webhooks/stripe',
      headers: webhookHeaders,
      payload: JSON.stringify(evt),
    });
    expect(r1.json<{ processed: boolean }>().processed).toBe(true);

    // Reenvío del mismo evento → no se procesa de nuevo.
    const r2 = await app.inject({
      method: 'POST',
      url: '/webhooks/stripe',
      headers: webhookHeaders,
      payload: JSON.stringify(evt),
    });
    expect(r2.json<{ processed: boolean }>().processed).toBe(false);
  });

  it('rechaza un webhook sin firma', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/webhooks/stripe',
      headers: { 'content-type': 'application/json' },
      payload: '{}',
    });
    expect(res.statusCode).toBe(400);
  });

  it('un pago fallido genera una notificación de dunning', async () => {
    const evt = billing.makeEvent('invoice.payment_failed', {
      id: `in_${randomUUID()}`,
      customer: customerId,
    });
    await app.inject({
      method: 'POST',
      url: '/webhooks/stripe',
      headers: webhookHeaders,
      payload: JSON.stringify(evt),
    });
    const notif = await app.prisma.notification.findFirst({
      where: { title: 'Pago fallido' },
      orderBy: { createdAt: 'desc' },
    });
    expect(notif).not.toBeNull();
    expect(notif?.priority).toBe('HIGH');
  });
});

describe('facturación desactivada', () => {
  it('responde 503 cuando no hay gateway', async () => {
    const noBilling = await buildApp(TEST_ENV, { billing: null });
    await noBilling.ready();
    const reg = await noBilling.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: `nob_${randomUUID()}@finvault.test`, password: 'Segura123' },
    });
    expect(reg.statusCode).toBe(201);
    const login = await noBilling.inject({
      method: 'POST',
      url: '/auth/login',
      payload: reg.json<{ user: { email: string } }>().user
        ? { email: reg.json<{ user: { email: string } }>().user.email, password: 'Segura123' }
        : {},
    });
    const tok = login.json<{ accessToken: string }>().accessToken;
    const res = await noBilling.inject({
      method: 'POST',
      url: '/billing/setup-intent',
      headers: { authorization: `Bearer ${tok}` },
    });
    expect(res.statusCode).toBe(503);
    await noBilling.close();
  });
});
