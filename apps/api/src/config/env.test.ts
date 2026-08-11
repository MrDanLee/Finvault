import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const validProductionEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://finvault:encoded-random-password@postgres:5432/finvault',
  REDIS_URL: 'redis://redis:6379',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  COOKIE_SECRET: 'c'.repeat(32),
  ENCRYPTION_KEY: 'd'.repeat(64),
  WEB_URL: 'https://finvault.mrdanlee.dev',
  API_URL: 'https://api.finvault.mrdanlee.dev',
  GIT_SHA: 'e'.repeat(40),
};

describe('loadEnv', () => {
  it('accepts the production contract and normalizes empty optional integrations', () => {
    const env = loadEnv({
      ...validProductionEnv,
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      STRIPE_SECRET_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
    });

    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(env.STRIPE_SECRET_KEY).toBeUndefined();
  });

  it('rejects insecure production placeholders and HTTP public URLs', () => {
    expect(() =>
      loadEnv({
        ...validProductionEnv,
        JWT_ACCESS_SECRET: 'CHANGE_ME_MINIMUM_32_RANDOM_CHARACTERS',
        WEB_URL: 'http://localhost:3000',
      }),
    ).toThrow(/Variables de entorno inválidas/);
  });

  it('does not apply local defaults to missing production variables', () => {
    const { REDIS_URL: _redisUrl, ...withoutRedis } = validProductionEnv;

    expect(() => loadEnv(withoutRedis)).toThrow(/REDIS_URL: Obligatoria en producción/);
  });

  it('rejects a partially configured optional integration', () => {
    expect(() => loadEnv({ ...validProductionEnv, GOOGLE_CLIENT_ID: 'google-client-id' })).toThrow(
      /deben configurarse juntos/,
    );
  });

  it('requires a full Git SHA in production', () => {
    expect(() => loadEnv({ ...validProductionEnv, GIT_SHA: 'development' })).toThrow(
      /GIT_SHA: Debe ser el SHA Git completo/,
    );
  });

  it('keeps development and test defaults compatible', () => {
    expect(
      loadEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://finvault:finvault@localhost:5432/finvault',
        JWT_ACCESS_SECRET: 'test-access-secret',
        JWT_REFRESH_SECRET: 'test-refresh-secret',
        COOKIE_SECRET: 'test-cookie-secret',
        ENCRYPTION_KEY: '0'.repeat(64),
      }).WEB_URL,
    ).toBe('http://localhost:3000');
  });
});
