import { describe, it, expect } from 'vitest';
import { createMemoryCache, createTieredCache } from './cache.js';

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

describe('createTieredCache', () => {
  it('un hit en L2 rellena L1 (warm-up)', async () => {
    const l1 = createMemoryCache();
    const l2 = createMemoryCache();
    await l2.set('k', 99, 60); // solo en L2
    expect(await l1.get('k')).toBeNull();
    const value = await createTieredCache(l1, l2).get('k');
    expect(value).toBe(99);
    expect(await l1.get('k')).toBe(99); // ahora también en L1
  });

  it('getOrSet calcula una vez y escribe ambos niveles', async () => {
    const l1 = createMemoryCache();
    const l2 = createMemoryCache();
    const tiered = createTieredCache(l1, l2);
    let calls = 0;
    const fn = () => {
      calls++;
      return Promise.resolve(7);
    };
    await tiered.getOrSet('k', 60, fn);
    await tiered.getOrSet('k', 60, fn);
    expect(calls).toBe(1);
    expect(await l1.get('k')).toBe(7);
    expect(await l2.get('k')).toBe(7);
  });

  it('delByPrefix invalida en ambos niveles', async () => {
    const l1 = createMemoryCache();
    const l2 = createMemoryCache();
    const tiered = createTieredCache(l1, l2);
    await tiered.set('stats:u:a', 1, 60);
    await tiered.delByPrefix('stats:u:');
    expect(await l1.get('stats:u:a')).toBeNull();
    expect(await l2.get('stats:u:a')).toBeNull();
  });
});
