import { describe, it, expect } from 'vitest';
import { periodWindow, toBudgetStatus } from './budget.service.js';

describe('periodWindow', () => {
  const now = new Date(2026, 5, 17); // 17 jun 2026 (mié)

  it('MONTHLY abarca todo el mes', () => {
    const { start, end } = periodWindow('MONTHLY', now);
    expect(start.getDate()).toBe(1);
    expect(end.getMonth()).toBe(5);
    expect(end.getDate()).toBe(30);
  });
  it('YEARLY abarca todo el año', () => {
    const { start, end } = periodWindow('YEARLY', now);
    expect(start.getMonth()).toBe(0);
    expect(end.getMonth()).toBe(11);
  });
  it('WEEKLY empieza en lunes', () => {
    const { start } = periodWindow('WEEKLY', now);
    expect(start.getDay()).toBe(1); // lunes
  });
});

describe('toBudgetStatus', () => {
  const budget = {
    id: 'b1',
    categoryId: 'c1',
    limitCents: 10000,
    period: 'MONTHLY' as const,
  };

  it('calcula restante y porcentaje', () => {
    const status = toBudgetStatus({ ...budget } as never, 6000);
    expect(status.remainingCents).toBe(4000);
    expect(status.percent).toBe(60);
  });
  it('porcentaje supera 100 si se excede', () => {
    const status = toBudgetStatus({ ...budget } as never, 15000);
    expect(status.percent).toBe(150);
    expect(status.remainingCents).toBe(-5000);
  });
});
