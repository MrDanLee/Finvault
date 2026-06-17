import bcrypt from 'bcryptjs';

/**
 * Hashing de contraseñas con bcrypt.
 *
 * Usamos `bcryptjs` (implementación en JS puro) en lugar del binding nativo
 * para evitar problemas de compilación nativa multiplataforma; el algoritmo y
 * el formato del hash son idénticos a `bcrypt`.
 */

export function hashPassword(plain: string, rounds: number): Promise<string> {
  return bcrypt.hash(plain, rounds);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
