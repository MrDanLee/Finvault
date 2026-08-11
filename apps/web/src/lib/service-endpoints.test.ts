import { afterEach, describe, expect, it, vi } from 'vitest';

async function loadEndpoints(nodeEnv: string) {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.resetModules();
  return import('./service-endpoints');
}

describe('service endpoints', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses same-origin paths in production', async () => {
    const endpoints = await loadEndpoints('production');

    expect(endpoints.API_BASE_URL).toBe('/api');
    expect(endpoints.SOCKET_ORIGIN).toBeUndefined();
    expect(endpoints.dashboardStreamUrl('a+b')).toBe('/api/stream/dashboard?token=a%2Bb');
  });

  it('keeps the separate local API during development', async () => {
    const endpoints = await loadEndpoints('development');

    expect(endpoints.API_BASE_URL).toBe('http://localhost:3001');
    expect(endpoints.SOCKET_ORIGIN).toBe('http://localhost:3001');
  });
});
