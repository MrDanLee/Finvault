import { describe, it, expect } from 'vitest';
import { centsToUnits, unitsToCents, formatMoney } from './money.js';

/** Casos límite del manejo de dinero: el dinero SIEMPRE debe cuadrar. */
describe('money — edge cases', () => {
  it('centsToUnits/unitsToCents son inversas exactas (sin floats sueltos)', () => {
    expect(unitsToCents(0.1 + 0.2)).toBe(30); // 0.30000000000000004 → 30
    expect(centsToUnits(30)).toBe(0.3);
    expect(unitsToCents(centsToUnits(12345))).toBe(12345);
  });

  it('maneja cero y negativos', () => {
    expect(centsToUnits(0)).toBe(0);
    expect(unitsToCents(-5)).toBe(-500);
    expect(formatMoney(-100, 'USD', 'en-US')).toContain('1.00');
  });

  it('redondea correctamente al convertir a centavos', () => {
    expect(unitsToCents(2.346)).toBe(235); // redondea hacia arriba
    expect(unitsToCents(2.344)).toBe(234); // redondea hacia abajo
  });

  it('formatea importes grandes', () => {
    expect(formatMoney(100_000_000, 'USD', 'en-US')).toContain('1,000,000');
  });

  it('soporta distintas monedas', () => {
    expect(formatMoney(5000, 'EUR', 'es-ES')).toMatch(/50/);
  });
});
