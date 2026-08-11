import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../app.js';
import { TEST_ENV } from '../test/env.js';

describe('rutas de salud', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(TEST_ENV);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /health permanece vivo aunque fallen PostgreSQL y Redis', async () => {
    const postgresProbe = vi
      .spyOn(app.prisma, '$queryRaw')
      .mockRejectedValue(new Error('database down'));
    const redisProbe = vi.spyOn(app, 'checkRedis').mockRejectedValue(new Error('redis down'));
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok', gitSha: 'test-git-sha' });
    expect(postgresProbe).not.toHaveBeenCalled();
    expect(redisProbe).not.toHaveBeenCalled();
  });

  it('GET /version identifica el SHA desplegado', async () => {
    const res = await app.inject({ method: 'GET', url: '/version' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      apiVersion: 1,
      gitSha: 'test-git-sha',
      environment: 'test',
    });
  });

  it('GET /ready devuelve 200 con PostgreSQL y Redis disponibles', async () => {
    vi.spyOn(app.prisma, '$queryRaw').mockResolvedValue([{ '?column?': 1 }]);
    vi.spyOn(app, 'checkRedis').mockResolvedValue(undefined);
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      status: 'ready',
      checks: { postgres: 'ok', redis: 'ok' },
    });
  });

  it('GET /ready devuelve 503 si PostgreSQL falla', async () => {
    vi.spyOn(app.prisma, '$queryRaw').mockRejectedValue(new Error('database down'));
    vi.spyOn(app, 'checkRedis').mockResolvedValue(undefined);
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      status: 'not-ready',
      checks: { postgres: 'down', redis: 'ok' },
    });
  });

  it('GET /ready devuelve 503 si Redis falla', async () => {
    vi.spyOn(app.prisma, '$queryRaw').mockResolvedValue([{ '?column?': 1 }]);
    vi.spyOn(app, 'checkRedis').mockRejectedValue(new Error('redis down'));
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      status: 'not-ready',
      checks: { postgres: 'ok', redis: 'down' },
    });
  });
});
