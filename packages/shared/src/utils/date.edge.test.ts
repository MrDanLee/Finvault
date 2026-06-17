import { describe, it, expect } from 'vitest';
import { formatDate, startOfMonth, endOfMonth } from './date.js';

describe('date utils', () => {
  it('formatDate acepta string y Date', () => {
    expect(formatDate('2026-06-17', 'es-ES')).toMatch(/2026/);
    expect(formatDate(new Date('2026-01-01'), 'en-US')).toMatch(/2026/);
  });

  it('startOfMonth es el día 1 a medianoche', () => {
    const d = startOfMonth(new Date(2026, 5, 17, 14, 30));
    expect(d.getDate()).toBe(1);
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
  });

  it('endOfMonth captura el último día del mes', () => {
    expect(endOfMonth(new Date(2026, 1, 10)).getDate()).toBe(28); // feb 2026 (no bisiesto)
    expect(endOfMonth(new Date(2026, 5, 1)).getDate()).toBe(30); // junio
    expect(endOfMonth(new Date(2024, 1, 1)).getDate()).toBe(29); // feb 2024 bisiesto
  });
});
