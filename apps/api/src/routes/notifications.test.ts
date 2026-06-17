import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';
import { createNotification } from '../services/notification.service.js';

let app: FastifyInstance;
let token: string;
let userId: string;

beforeAll(async () => {
  app = await buildApp(TEST_ENV);
  await app.ready();
  const email = `nt_${randomUUID()}@finvault.test`;
  const reg = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email, password: 'Segura123' },
  });
  userId = reg.json<{ user: { id: string } }>().user.id;
  const login = await app.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email, password: 'Segura123' },
  });
  token = login.json<{ accessToken: string }>().accessToken;
});

afterAll(async () => {
  await app.close();
});

function auth() {
  return { authorization: `Bearer ${token}` };
}

describe('notificaciones', () => {
  it('requiere autenticación', async () => {
    const res = await app.inject({ method: 'GET', url: '/notifications' });
    expect(res.statusCode).toBe(401);
  });

  it('lista, cuenta no leídas, marca leída y elimina', async () => {
    for (let i = 0; i < 3; i++) {
      await createNotification(app.prisma, userId, {
        type: 'SYSTEM',
        title: `N${i}`,
        message: 'msg',
      });
    }

    const list = await app.inject({ method: 'GET', url: '/notifications', headers: auth() });
    const items = list.json<{ notifications: { id: string }[] }>().notifications;
    expect(items.length).toBeGreaterThanOrEqual(3);

    const count1 = await app.inject({
      method: 'GET',
      url: '/notifications/unread-count',
      headers: auth(),
    });
    const before = count1.json<{ count: number }>().count;
    expect(before).toBeGreaterThanOrEqual(3);

    await app.inject({
      method: 'PATCH',
      url: `/notifications/${items[0]!.id}/read`,
      headers: auth(),
    });
    const count2 = await app.inject({
      method: 'GET',
      url: '/notifications/unread-count',
      headers: auth(),
    });
    expect(count2.json<{ count: number }>().count).toBe(before - 1);

    const del = await app.inject({
      method: 'DELETE',
      url: `/notifications/${items[0]!.id}`,
      headers: auth(),
    });
    expect(del.statusCode).toBe(204);
  });

  it('read-all deja el contador a cero', async () => {
    await createNotification(app.prisma, userId, { type: 'SYSTEM', title: 'X', message: 'y' });
    await app.inject({ method: 'POST', url: '/notifications/read-all', headers: auth() });
    const count = await app.inject({
      method: 'GET',
      url: '/notifications/unread-count',
      headers: auth(),
    });
    expect(count.json<{ count: number }>().count).toBe(0);
  });

  it('paginación por cursor devuelve páginas distintas', async () => {
    const first = await app.inject({
      method: 'GET',
      url: '/notifications?limit=2',
      headers: auth(),
    });
    const body = first.json<{ notifications: { id: string }[]; nextCursor: string | null }>();
    expect(body.notifications).toHaveLength(2);
    if (body.nextCursor) {
      const second = await app.inject({
        method: 'GET',
        url: `/notifications?limit=2&cursor=${body.nextCursor}`,
        headers: auth(),
      });
      const ids = new Set(body.notifications.map((n) => n.id));
      const page2 = second.json<{ notifications: { id: string }[] }>().notifications;
      expect(page2.every((n) => !ids.has(n.id))).toBe(true);
    }
  });
});

describe('alertas configurables', () => {
  it('CRUD completo de reglas de alerta', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/alerts',
      headers: auth(),
      payload: { type: 'SPEND_OVER', thresholdCents: 5000, channels: ['PUSH', 'EMAIL'] },
    });
    expect(created.statusCode).toBe(201);
    const alert = created.json<{ alert: { id: string; enabled: boolean } }>().alert;
    expect(alert.enabled).toBe(true);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/alerts/${alert.id}`,
      headers: auth(),
      payload: { enabled: false },
    });
    expect(patched.json<{ alert: { enabled: boolean } }>().alert.enabled).toBe(false);

    const list = await app.inject({ method: 'GET', url: '/alerts', headers: auth() });
    expect(list.json<{ alerts: unknown[] }>().alerts.length).toBeGreaterThanOrEqual(1);

    const del = await app.inject({
      method: 'DELETE',
      url: `/alerts/${alert.id}`,
      headers: auth(),
    });
    expect(del.statusCode).toBe(204);
  });

  it('rechaza una alerta sin canales', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/alerts',
      headers: auth(),
      payload: { type: 'SPEND_OVER', thresholdCents: 5000, channels: [] },
    });
    expect(res.statusCode).toBe(400);
  });
});
