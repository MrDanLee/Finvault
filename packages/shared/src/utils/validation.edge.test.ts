import { describe, it, expect } from 'vitest';
import { isValidEmail, checkPasswordStrength } from './validation.js';

describe('isValidEmail — edge cases', () => {
  it('acepta emails válidos', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail('user.name+tag@finvault.dev')).toBe(true);
  });
  it('rechaza inválidos', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('sin-arroba.com')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('a @b.co')).toBe(false);
  });
});

describe('checkPasswordStrength — edge cases', () => {
  it('una contraseña fuerte es válida (score 4)', () => {
    const r = checkPasswordStrength('Segura123');
    expect(r.valid).toBe(true);
    expect(r.score).toBe(4);
    expect(r.issues).toHaveLength(0);
  });
  it('detecta cada requisito que falta', () => {
    expect(checkPasswordStrength('corta').issues.length).toBeGreaterThan(0);
    expect(checkPasswordStrength('todominusculas1').issues).toContain('Debe incluir una mayúscula');
    expect(checkPasswordStrength('TODOMAYUS1').issues).toContain('Debe incluir una minúscula');
    expect(checkPasswordStrength('SinNumeros').issues).toContain('Debe incluir un número');
  });
  it('contraseña vacía: score 0 e inválida', () => {
    const r = checkPasswordStrength('');
    expect(r.valid).toBe(false);
    expect(r.score).toBe(0);
  });
  it('soporta unicode en la contraseña', () => {
    expect(checkPasswordStrength('Contraseña123').valid).toBe(true);
  });
});
