import { describe, it, expect, vi } from 'vitest';
import { createSingleFlight } from './singleflight.js';

describe('createSingleFlight', () => {
  it('coalesce llamadas concurrentes a la misma clave en una sola ejecución', async () => {
    const flight = createSingleFlight<number>();
    const fn = vi.fn(() => new Promise<number>((resolve) => setTimeout(() => resolve(42), 20)));

    const [a, b, c] = await Promise.all([flight('k', fn), flight('k', fn), flight('k', fn)]);

    expect([a, b, c]).toEqual([42, 42, 42]);
    expect(fn).toHaveBeenCalledTimes(1); // una sola ejecución para las 3
  });

  it('claves distintas se ejecutan por separado', async () => {
    const flight = createSingleFlight<number>();
    const fn = vi.fn((n: number) => Promise.resolve(n));
    await Promise.all([flight('a', () => fn(1)), flight('b', () => fn(2))]);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('tras resolver, una nueva llamada vuelve a ejecutar', async () => {
    const flight = createSingleFlight<number>();
    const fn = vi.fn(() => Promise.resolve(1));
    await flight('k', fn);
    await flight('k', fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
