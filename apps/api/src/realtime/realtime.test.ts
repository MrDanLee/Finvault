import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { type AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { io as ioClient, type Socket } from 'socket.io-client';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';
import { registerUser } from '../services/auth.service.js';
import { signAccessToken } from '../services/token.service.js';
import { notify } from './notifier.js';

let app: FastifyInstance;
let url: string;
let token: string;
let userId: string;

beforeAll(async () => {
  app = await buildApp(TEST_ENV);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = app.server.address() as AddressInfo;
  url = `http://127.0.0.1:${port}`;

  const user = await registerUser(app.prisma, TEST_ENV, {
    email: `ws_${randomUUID()}@finvault.test`,
    password: 'Segura123',
  });
  userId = user.id;
  token = signAccessToken(app, user);
});

afterAll(async () => {
  await app.close();
});

/** Conecta un cliente y resuelve true si conecta, false si es rechazado. */
function tryConnect(auth?: Record<string, string>): Promise<{ ok: boolean; socket: Socket }> {
  const socket = ioClient(url, {
    transports: ['websocket'],
    forceNew: true,
    ...(auth ? { auth } : {}),
  });
  return new Promise((resolve) => {
    socket.on('connect', () => resolve({ ok: true, socket }));
    socket.on('connect_error', () => resolve({ ok: false, socket }));
    setTimeout(() => resolve({ ok: false, socket }), 3000);
  });
}

describe('WebSocket', () => {
  it('rechaza la conexión sin token', async () => {
    const { ok, socket } = await tryConnect();
    expect(ok).toBe(false);
    socket.close();
  });

  it('rechaza la conexión con un token inválido', async () => {
    const { ok, socket } = await tryConnect({ token: 'no-es-un-jwt' });
    expect(ok).toBe(false);
    socket.close();
  });

  it('acepta la conexión con un token válido', async () => {
    const { ok, socket } = await tryConnect({ token });
    expect(ok).toBe(true);
    socket.close();
  });

  it('entrega una notificación en tiempo real a la sala del usuario', async () => {
    const { ok, socket } = await tryConnect({ token });
    expect(ok).toBe(true);

    const received = new Promise<string>((resolve) => {
      socket.on('notification:new', (n: { title: string }) => resolve(n.title));
    });
    // Pequeña espera para garantizar que el socket se unió a su sala.
    await new Promise((r) => setTimeout(r, 150));

    await notify(app, userId, { type: 'SYSTEM', title: 'Hola en vivo', message: 'mensaje' });

    const title = await Promise.race([
      received,
      new Promise<string>((r) => setTimeout(() => r('TIMEOUT'), 3000)),
    ]);
    expect(title).toBe('Hola en vivo');
    socket.close();
  });

  it('no entrega notificaciones de otros usuarios', async () => {
    const other = await registerUser(app.prisma, TEST_ENV, {
      email: `ws2_${randomUUID()}@finvault.test`,
      password: 'Segura123',
    });
    const { ok, socket } = await tryConnect({ token });
    expect(ok).toBe(true);

    let leaked = false;
    socket.on('notification:new', () => {
      leaked = true;
    });
    await new Promise((r) => setTimeout(r, 150));

    // Notificación dirigida a OTRO usuario: no debe llegar a este socket.
    await notify(app, other.id, { type: 'SYSTEM', title: 'Privado', message: 'solo para otro' });
    await new Promise((r) => setTimeout(r, 500));

    expect(leaked).toBe(false);
    socket.close();
  });
});
