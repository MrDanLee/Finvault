/**
 * Validaciones reutilizables en cliente y servidor.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

export interface PasswordStrength {
  valid: boolean;
  score: 0 | 1 | 2 | 3 | 4;
  issues: string[];
}

/**
 * Evalúa la fortaleza de una contraseña.
 * Requisitos mínimos: 8+ caracteres, mayúscula, minúscula y dígito.
 */
export function checkPasswordStrength(password: string): PasswordStrength {
  const issues: string[] = [];
  if (password.length < 8) issues.push('Debe tener al menos 8 caracteres');
  if (!/[A-Z]/.test(password)) issues.push('Debe incluir una mayúscula');
  if (!/[a-z]/.test(password)) issues.push('Debe incluir una minúscula');
  if (!/\d/.test(password)) issues.push('Debe incluir un número');

  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /\d/.test(password),
  ].filter(Boolean).length as 0 | 1 | 2 | 3 | 4;

  return { valid: issues.length === 0, score: checks, issues };
}
