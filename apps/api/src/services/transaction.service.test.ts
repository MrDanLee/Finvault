import { describe, it, expect } from 'vitest';
import { balanceDelta } from './transaction.service.js';

describe('balanceDelta', () => {
  it('INCOME suma el importe', () => {
    expect(balanceDelta('INCOME', 1000)).toBe(1000);
  });
  it('EXPENSE resta el importe', () => {
    expect(balanceDelta('EXPENSE', 1000)).toBe(-1000);
  });
  it('TRANSFER no afecta el saldo (se maneja aparte)', () => {
    expect(balanceDelta('TRANSFER', 1000)).toBe(0);
  });
});
