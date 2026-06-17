import { describe, it, expect, vi } from 'vitest';
import { createBatchLoader } from './dataloader.js';

describe('createBatchLoader', () => {
  it('agrupa varias cargas del mismo tick en un solo batch', async () => {
    const batchFn = vi.fn((keys: number[]) =>
      Promise.resolve(new Map(keys.map((k) => [k, k * 10]))),
    );
    const loader = createBatchLoader(batchFn);

    const [a, b, c] = await Promise.all([loader.load(1), loader.load(2), loader.load(3)]);

    expect([a, b, c]).toEqual([10, 20, 30]);
    expect(batchFn).toHaveBeenCalledTimes(1); // una sola query para las 3 cargas
    expect(batchFn).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('deduplica claves repetidas', async () => {
    const batchFn = vi.fn((keys: number[]) =>
      Promise.resolve(new Map(keys.map((k) => [k, k * 10]))),
    );
    const loader = createBatchLoader(batchFn);

    await Promise.all([loader.load(5), loader.load(5), loader.load(5)]);

    expect(batchFn).toHaveBeenCalledWith([5]); // una sola clave única
  });

  it('memoiza: una segunda carga de la misma clave no re-consulta', async () => {
    const batchFn = vi.fn((keys: number[]) => Promise.resolve(new Map(keys.map((k) => [k, k]))));
    const loader = createBatchLoader(batchFn);
    await loader.load(1);
    await loader.load(1);
    expect(batchFn).toHaveBeenCalledTimes(1);
  });

  it('devuelve undefined para claves sin resultado', async () => {
    const loader = createBatchLoader<number, number>(() =>
      Promise.resolve(new Map<number, number>()),
    );
    expect(await loader.load(42)).toBeUndefined();
  });
});
