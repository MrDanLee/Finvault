import { describe, it, expect } from 'vitest';
import { advanceDate } from './recurring.service.js';

describe('advanceDate', () => {
  const base = new Date('2026-01-31T00:00:00Z');

  it('DAILY suma un día', () => {
    expect(advanceDate(new Date('2026-06-01'), 'DAILY').getUTCDate()).toBe(2);
  });
  it('WEEKLY suma 7 días', () => {
    const d = advanceDate(new Date('2026-06-01'), 'WEEKLY');
    expect(d.getUTCDate()).toBe(8);
  });
  it('MONTHLY avanza el mes', () => {
    const d = advanceDate(new Date('2026-06-15'), 'MONTHLY');
    expect(d.getMonth()).toBe(6); // julio (0-index)
  });
  it('YEARLY avanza el año', () => {
    const d = advanceDate(new Date('2026-06-15'), 'YEARLY');
    expect(d.getFullYear()).toBe(2027);
  });
  it('no muta la fecha original', () => {
    advanceDate(base, 'MONTHLY');
    expect(base.toISOString()).toBe('2026-01-31T00:00:00.000Z');
  });
});
