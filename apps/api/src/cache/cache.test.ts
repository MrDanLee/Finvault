import { describe, it, expect } from 'vitest';
import { createMemoryCache } from './cache.js';

describe('createMemoryCache', () => {
  it('getOrSet calcula una vez y luego sirve de caché', async () => {
    const cache = createMemoryCache();
    let calls = 0;
    const fn = () => {
      calls++;
      return Promise.resolve({ value: 7 });
    };
    const a = await cache.getOrSet('k', 60, fn);
    const b = await cache.getOrSet('k', 60, fn);
    expect(a.value).toBe(7);
    expect(b.value).toBe(7);
    expect(calls).toBe(1);
  });

  it('del invalida una clave concreta', async () => {
    const cache = createMemoryCache();
    await cache.set('k', 1, 60);
    await cache.del('k');
    expect(await cache.get('k')).toBeNull();
  });

  it('delByPrefix invalida un grupo de claves', async () => {
    const cache = createMemoryCache();
    await cache.set('stats:u1:summary', 1, 60);
    await cache.set('stats:u1:monthly', 2, 60);
    await cache.set('stats:u2:summary', 3, 60);
    await cache.delByPrefix('stats:u1:');
    expect(await cache.get('stats:u1:summary')).toBeNull();
    expect(await cache.get('stats:u1:monthly')).toBeNull();
    expect(await cache.get('stats:u2:summary')).toBe(3);
  });

  it('expira las entradas según su TTL', async () => {
    const cache = createMemoryCache();
    await cache.set('k', 1, 0); // TTL 0s → ya expirada
    await new Promise((r) => setTimeout(r, 5));
    expect(await cache.get('k')).toBeNull();
  });
});
