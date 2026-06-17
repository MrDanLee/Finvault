import { describe, it, expect } from 'vitest';
import { centsToUnits, unitsToCents, formatMoney } from './money.js';

describe('money', () => {
  it('convierte centavos a unidades', () => {
    expect(centsToUnits(12345)).toBe(123.45);
  });

  it('convierte unidades a centavos redondeando', () => {
    expect(unitsToCents(123.45)).toBe(12345);
    expect(unitsToCents(0.1 + 0.2)).toBe(30);
  });

  it('formatea importes como moneda', () => {
    const result = formatMoney(123456, 'USD', 'en-US');
    expect(result).toContain('1,234.56');
  });
});
