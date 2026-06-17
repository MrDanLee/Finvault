import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { LightMyRequestResponse } from 'fastify';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';
import { createVerificationToken } from '../services/verification.service.js';

/** Parsea el cuerpo JSON de una respuesta de inject con un tipo concreto. */
function parse<T>(res: LightMyRequestResponse): T {
  return res.json<T>();
}

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp(TEST_ENV);
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

function uniqueEmail(): string {
  return `test_${randomUUID()}@finvault.test`;
}

function extractRefreshCookie(res: { headers: Record<string, unknown> }): string {
  const raw = String(res.headers['set-cookie']);
  const m = /finvault_rt=([^;]+)/.exec(raw);
  return m ? decodeURIComponent(m[1]!) : '';
}

async function registerAndLogin(): Promise<{
  email: string;
  accessToken: string;
  refreshCookie: string;
}> {
  const email = uniqueEmail();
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
  const data = parse<{ accessToken: string }>(login);
  return { email, accessToken: data.accessToken, refreshCookie: extractRefreshCookie(login) };
}

describe('registro', () => {
  it('registra un usuario nuevo (201)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: uniqueEmail(), password: 'Segura123', name: 'Tester' },
    });
    expect(res.statusCode).toBe(201);
    const body = parse<{ user: { passwordHash?: string } }>(res);
    expect(body.user).not.toHaveProperty('passwordHash');
  });

  it('rechaza email inválido (400)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: 'no-email', password: 'Segura123' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rechaza contraseña débil (400)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email: uniqueEmail(), password: 'debil' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rechaza email duplicado (409)', async () => {
    const email = uniqueEmail();
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'Segura123' },
    });
    const dup = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'Segura123' },
    });
    expect(dup.statusCode).toBe(409);
  });
});

describe('login', () => {
  it('inicia sesión con credenciales válidas (200 + cookie)', async () => {
    const { accessToken, refreshCookie } = await registerAndLogin();
    expect(accessToken.length).toBeGreaterThan(20);
    expect(refreshCookie.length).toBeGreaterThan(10);
  });

  it('rechaza contraseña incorrecta (401)', async () => {
    const { email } = await registerAndLogin();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Incorrecta1' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('rechaza usuario inexistente (401)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: uniqueEmail(), password: 'Segura123' },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('rutas protegidas', () => {
  it('/auth/me sin token devuelve 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/auth/me' });
    expect(res.statusCode).toBe(401);
  });

  it('/auth/me con token válido devuelve el usuario', async () => {
    const { email, accessToken } = await registerAndLogin();
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(parse<{ user: { email: string } }>(res).user.email).toBe(email);
  });

  it('/auth/me con token inválido devuelve 401', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: 'Bearer token.falso.aqui' },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('refresh token rotation', () => {
  it('rota el refresh token (200)', async () => {
    const { refreshCookie } = await registerAndLogin();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { finvault_rt: refreshCookie },
    });
    expect(res.statusCode).toBe(200);
    expect(extractRefreshCookie(res)).not.toBe(refreshCookie);
  });

  it('detecta reutilización y revoca la familia (401)', async () => {
    const { refreshCookie } = await registerAndLogin();
    const first = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { finvault_rt: refreshCookie },
    });
    const newCookie = extractRefreshCookie(first);

    const reuse = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { finvault_rt: refreshCookie },
    });
    expect(reuse.statusCode).toBe(401);

    const afterReuse = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      cookies: { finvault_rt: newCookie },
    });
    expect(afterReuse.statusCode).toBe(401);
  });
});

describe('verificación de email', () => {
  it('verifica el email con un token válido (200)', async () => {
    const email = uniqueEmail();
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'Segura123' },
    });
    const userId = parse<{ user: { id: string } }>(reg).user.id;
    const token = await createVerificationToken(app.prisma, userId, 'EMAIL_VERIFICATION');
    const res = await app.inject({ method: 'POST', url: '/auth/verify-email', payload: { token } });
    expect(res.statusCode).toBe(200);

    const reuse = await app.inject({
      method: 'POST',
      url: '/auth/verify-email',
      payload: { token },
    });
    expect(reuse.statusCode).toBe(400);
  });

  it('rechaza un token inválido (400)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/verify-email',
      payload: { token: 'inexistente' },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('recuperación de contraseña', () => {
  it('forgot-password responde 200 exista o no el email', async () => {
    const { email } = await registerAndLogin();
    const exists = await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      payload: { email },
    });
    const missing = await app.inject({
      method: 'POST',
      url: '/auth/forgot-password',
      payload: { email: uniqueEmail() },
    });
    expect(exists.statusCode).toBe(200);
    expect(missing.statusCode).toBe(200);
  });

  it('resetea la contraseña con un token válido', async () => {
    const email = uniqueEmail();
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'Vieja12345' },
    });
    const userId = parse<{ user: { id: string } }>(reg).user.id;
    const token = await createVerificationToken(app.prisma, userId, 'PASSWORD_RESET');

    const reset = await app.inject({
      method: 'POST',
      url: '/auth/reset-password',
      payload: { token, password: 'Nueva12345' },
    });
    expect(reset.statusCode).toBe(200);

    const oldLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Vieja12345' },
    });
    const newLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Nueva12345' },
    });
    expect(oldLogin.statusCode).toBe(401);
    expect(newLogin.statusCode).toBe(200);
  });
});

describe('autorización por roles', () => {
  it('un USER no puede acceder a /admin/users (403)', async () => {
    const { accessToken } = await registerAndLogin();
    const res = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('un ADMIN sí puede acceder a /admin/users (200)', async () => {
    const email = uniqueEmail();
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { email, password: 'Segura123' },
    });
    const userId = parse<{ user: { id: string } }>(reg).user.id;
    await app.prisma.user.update({ where: { id: userId }, data: { role: 'ADMIN' } });
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Segura123' },
    });
    const token = parse<{ accessToken: string }>(login).accessToken;
    const res = await app.inject({
      method: 'GET',
      url: '/admin/users',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
  });
});

describe('cambio de contraseña', () => {
  it('rechaza si la contraseña actual es incorrecta (401)', async () => {
    const { accessToken } = await registerAndLogin();
    const res = await app.inject({
      method: 'POST',
      url: '/users/me/password',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: 'NoEsLaMia1', newPassword: 'Otra123456' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('cambia la contraseña con la actual correcta (200)', async () => {
    const { email, accessToken } = await registerAndLogin();
    const res = await app.inject({
      method: 'POST',
      url: '/users/me/password',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: 'Segura123', newPassword: 'Otra123456' },
    });
    expect(res.statusCode).toBe(200);
    const relogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Otra123456' },
    });
    expect(relogin.statusCode).toBe(200);
  });
});

describe('perfil', () => {
  it('actualiza el nombre del usuario (200)', async () => {
    const { accessToken } = await registerAndLogin();
    const res = await app.inject({
      method: 'PATCH',
      url: '/users/me',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: 'Nombre Nuevo' },
    });
    expect(res.statusCode).toBe(200);
    expect(parse<{ user: { name: string } }>(res).user.name).toBe('Nombre Nuevo');
  });
});
