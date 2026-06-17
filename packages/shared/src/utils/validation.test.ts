import { describe, it, expect } from 'vitest';
import { isValidEmail, checkPasswordStrength } from './validation.js';

describe('validation', () => {
  it('valida emails correctos', () => {
    expect(isValidEmail('demo@finvault.dev')).toBe(true);
    expect(isValidEmail('no-es-email')).toBe(false);
  });

  it('detecta contraseñas débiles', () => {
    const weak = checkPasswordStrength('abc');
    expect(weak.valid).toBe(false);
    expect(weak.issues.length).toBeGreaterThan(0);
  });

  it('acepta contraseñas fuertes', () => {
    const strong = checkPasswordStrength('Segura123');
    expect(strong.valid).toBe(true);
    expect(strong.score).toBe(4);
  });
});
