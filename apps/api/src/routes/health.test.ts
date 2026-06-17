import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

  it('GET /health devuelve estado ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
  });

  it('GET /ready devuelve estado ready', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ready' });
  });
});
