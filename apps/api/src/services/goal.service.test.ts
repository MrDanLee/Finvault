import { describe, it, expect } from 'vitest';
import { suggestedMonthlyCents } from './goal.service.js';

describe('suggestedMonthlyCents', () => {
  it('reparte lo que falta entre los meses restantes', () => {
    const now = new Date('2026-01-01');
    const goal = { targetCents: 300000, currentCents: 0, targetDate: new Date('2026-04-01') };
    // 3000.00 en 3 meses → 1000.00/mes
    expect(suggestedMonthlyCents(goal, now)).toBe(100000);
  });
  it('devuelve 0 si la meta ya está cubierta', () => {
    const goal = { targetCents: 1000, currentCents: 1000, targetDate: new Date('2026-04-01') };
    expect(suggestedMonthlyCents(goal, new Date('2026-01-01'))).toBe(0);
  });
  it('devuelve 0 si no hay fecha objetivo', () => {
    expect(suggestedMonthlyCents({ targetCents: 1000, currentCents: 0, targetDate: null })).toBe(0);
  });
  it('usa al menos 1 mes si la fecha ya pasó o es este mes', () => {
    const now = new Date('2026-04-01');
    const goal = { targetCents: 50000, currentCents: 0, targetDate: new Date('2026-04-15') };
    expect(suggestedMonthlyCents(goal, now)).toBe(50000);
  });
});
