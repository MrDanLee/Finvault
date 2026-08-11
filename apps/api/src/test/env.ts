import type { Env } from '../config/env.js';

/**
 * Entorno de prueba con valores deterministas.
 * `DATABASE_URL` apunta a la base local; los tests de integración usan la BD
 * real levantada con Docker (ver scripts del proyecto).
 */
export const TEST_ENV: Env = {
  NODE_ENV: 'test',
  DATABASE_URL:
    process.env.DATABASE_URL ??
    'postgresql://finvault:finvault@localhost:5432/finvault?schema=public',
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
  API_PORT: 3001,
  API_HOST: '0.0.0.0',
  GIT_SHA: 'test-git-sha',
  LOG_LEVEL: 'silent',
  JWT_ACCESS_SECRET: 'test-access-secret-0123456789',
  JWT_REFRESH_SECRET: 'test-refresh-secret-0123456789',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_IN: '7d',
  COOKIE_SECRET: 'test-cookie-secret-0123456789',
  BCRYPT_ROUNDS: 10,
  ENCRYPTION_KEY: '0'.repeat(64),
  WEB_URL: 'http://localhost:3000',
  API_URL: 'http://localhost:3001',
  STRIPE_PRICE_PRO: 'price_test_pro',
  STRIPE_PRICE_ENTERPRISE: 'price_test_enterprise',
};
