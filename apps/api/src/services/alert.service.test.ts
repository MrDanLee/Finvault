import { describe, it, expect } from 'vitest';
import { ruleFires, alertMessage, type AlertContext } from './alert.service.js';

const base: AlertContext = { type: 'EXPENSE', amountCents: 0, accountBalanceCents: 0 };

describe('ruleFires', () => {
  it('SPEND_OVER se dispara con un gasto por encima del umbral', () => {
    const rule = { type: 'SPEND_OVER' as const, thresholdCents: 5000 };
    expect(ruleFires(rule, { ...base, type: 'EXPENSE', amountCents: 6000 })).toBe(true);
    expect(ruleFires(rule, { ...base, type: 'EXPENSE', amountCents: 5000 })).toBe(false); // no estricto
    expect(ruleFires(rule, { ...base, type: 'INCOME', amountCents: 6000 })).toBe(false);
  });

  it('INCOME_OVER solo aplica a ingresos', () => {
    const rule = { type: 'INCOME_OVER' as const, thresholdCents: 10000 };
    expect(ruleFires(rule, { ...base, type: 'INCOME', amountCents: 20000 })).toBe(true);
    expect(ruleFires(rule, { ...base, type: 'EXPENSE', amountCents: 20000 })).toBe(false);
  });

  it('BALANCE_UNDER se dispara cuando el saldo cae por debajo', () => {
    const rule = { type: 'BALANCE_UNDER' as const, thresholdCents: 10000 };
    expect(ruleFires(rule, { ...base, accountBalanceCents: 9999 })).toBe(true);
    expect(ruleFires(rule, { ...base, accountBalanceCents: 10000 })).toBe(false);
  });
});

describe('alertMessage', () => {
  it('describe el umbral en formato monetario', () => {
    expect(alertMessage({ type: 'SPEND_OVER', thresholdCents: 5000 })).toContain('50.00');
    expect(alertMessage({ type: 'BALANCE_UNDER', thresholdCents: 25000 })).toContain('250.00');
  });
});
