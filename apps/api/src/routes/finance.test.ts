import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';

let app: FastifyInstance;
let token: string;

function parse<T>(res: LightMyRequestResponse): T {
  return res.json<T>();
}

beforeAll(async () => {
  app = await buildApp(TEST_ENV);
  await app.ready();
  const email = `fin_${randomUUID()}@finvault.test`;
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
  token = parse<{ accessToken: string }>(login).accessToken;
});

afterAll(async () => {
  await app.close();
});

function auth() {
  return { authorization: `Bearer ${token}` };
}

async function createAccount(balanceCents = 0): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/accounts',
    headers: auth(),
    payload: { name: 'Cuenta', type: 'CHECKING', balanceCents },
  });
  return parse<{ account: { id: string } }>(res).account.id;
}

async function balanceOf(id: string): Promise<number> {
  const res = await app.inject({ method: 'GET', url: `/accounts/${id}`, headers: auth() });
  return parse<{ account: { balanceCents: number } }>(res).account.balanceCents;
}

describe('cuentas', () => {
  it('requiere autenticación', async () => {
    const res = await app.inject({ method: 'GET', url: '/accounts' });
    expect(res.statusCode).toBe(401);
  });

  it('crea y lista cuentas', async () => {
    const id = await createAccount(50000);
    const list = await app.inject({ method: 'GET', url: '/accounts', headers: auth() });
    const accounts = parse<{ accounts: { id: string }[] }>(list).accounts;
    expect(accounts.some((a) => a.id === id)).toBe(true);
  });
});

describe('transacciones y saldo', () => {
  it('ingreso y gasto actualizan el saldo atómicamente', async () => {
    const acc = await createAccount(0);
    await app.inject({
      method: 'POST',
      url: '/transactions',
      headers: auth(),
      payload: { accountId: acc, type: 'INCOME', amountCents: 100000, description: 'Salario' },
    });
    await app.inject({
      method: 'POST',
      url: '/transactions',
      headers: auth(),
      payload: { accountId: acc, type: 'EXPENSE', amountCents: 30000, description: 'Renta' },
    });
    expect(await balanceOf(acc)).toBe(70000);
  });

  it('eliminar una transacción revierte el saldo', async () => {
    const acc = await createAccount(0);
    const res = await app.inject({
      method: 'POST',
      url: '/transactions',
      headers: auth(),
      payload: { accountId: acc, type: 'EXPENSE', amountCents: 5000, description: 'Test' },
    });
    const id = parse<{ transaction: { id: string } }>(res).transaction.id;
    expect(await balanceOf(acc)).toBe(-5000);
    await app.inject({ method: 'DELETE', url: `/transactions/${id}`, headers: auth() });
    expect(await balanceOf(acc)).toBe(0);
  });

  it('filtra por importe mínimo', async () => {
    const acc = await createAccount(0);
    for (const amt of [100, 5000, 9000]) {
      await app.inject({
        method: 'POST',
        url: '/transactions',
        headers: auth(),
        payload: { accountId: acc, type: 'EXPENSE', amountCents: amt, description: `g${amt}` },
      });
    }
    const res = await app.inject({
      method: 'GET',
      url: `/transactions?accountId=${acc}&minAmount=5000`,
      headers: auth(),
    });
    expect(parse<{ transactions: unknown[] }>(res).transactions).toHaveLength(2);
  });
});

describe('transferencias', () => {
  it('mueve dinero conservando la suma total', async () => {
    const from = await createAccount(100000);
    const to = await createAccount(0);
    const res = await app.inject({
      method: 'POST',
      url: '/transfers',
      headers: auth(),
      payload: { fromAccountId: from, toAccountId: to, amountCents: 40000 },
    });
    expect(res.statusCode).toBe(201);
    expect(await balanceOf(from)).toBe(60000);
    expect(await balanceOf(to)).toBe(40000);
  });

  it('rechaza transferencia a la misma cuenta', async () => {
    const acc = await createAccount(1000);
    const res = await app.inject({
      method: 'POST',
      url: '/transfers',
      headers: auth(),
      payload: { fromAccountId: acc, toAccountId: acc, amountCents: 100 },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('categorías, presupuestos y metas', () => {
  it('lista incluye categorías predefinidas', async () => {
    const res = await app.inject({ method: 'GET', url: '/categories', headers: auth() });
    const cats = parse<{ categories: { isDefault: boolean }[] }>(res).categories;
    expect(cats.some((c) => c.isDefault)).toBe(true);
  });

  it('crea un presupuesto y devuelve su estado', async () => {
    const cats = parse<{ categories: { id: string; type: string }[] }>(
      await app.inject({ method: 'GET', url: '/categories', headers: auth() }),
    ).categories;
    const expenseCat = cats.find((c) => c.type === 'EXPENSE')!;
    const res = await app.inject({
      method: 'POST',
      url: '/budgets',
      headers: auth(),
      payload: { categoryId: expenseCat.id, limitCents: 50000, period: 'MONTHLY' },
    });
    expect(res.statusCode).toBe(201);
    expect(parse<{ budget: { limitCents: number } }>(res).budget.limitCents).toBe(50000);
  });

  it('crea una meta, aporta y la completa', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/goals',
      headers: auth(),
      payload: { name: 'Vacaciones', targetCents: 10000 },
    });
    const goalId = parse<{ goal: { id: string } }>(created).goal.id;
    const contrib = await app.inject({
      method: 'POST',
      url: `/goals/${goalId}/contribute`,
      headers: auth(),
      payload: { amountCents: 10000 },
    });
    const goal = parse<{ goal: { completed: boolean; percent: number } }>(contrib).goal;
    expect(goal.completed).toBe(true);
    expect(goal.percent).toBe(100);
  });
});

describe('exportación', () => {
  it('exporta CSV', async () => {
    const acc = await createAccount(0);
    await app.inject({
      method: 'POST',
      url: '/transactions',
      headers: auth(),
      payload: { accountId: acc, type: 'EXPENSE', amountCents: 999, description: 'Exportar' },
    });
    const res = await app.inject({
      method: 'GET',
      url: '/transactions/export?format=csv',
      headers: auth(),
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.body).toContain('Fecha');
  });
});
