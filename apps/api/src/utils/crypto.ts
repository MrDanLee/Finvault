import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * Cifrado simétrico de datos sensibles con AES-256-GCM.
 *
 * GCM es un modo autenticado: además de cifrar, garantiza la integridad (si el
 * texto cifrado se manipula, el descifrado falla). Se usa para guardar datos
 * financieros sensibles (p. ej. números de cuenta) cifrados en la base de datos.
 *
 * Formato del valor cifrado: `iv.tag.ciphertext`, cada parte en base64.
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // recomendado para GCM
const KEY_LENGTH = 32; // AES-256

function getKey(hexKey: string): Buffer {
  const key = Buffer.from(hexKey, 'hex');
  if (key.length !== KEY_LENGTH) {
    throw new Error('ENCRYPTION_KEY debe representar 32 bytes (64 caracteres hex)');
  }
  return key;
}

/** Cifra un texto plano y devuelve `iv.tag.ciphertext` (base64). */
export function encrypt(plaintext: string, hexKey: string): string {
  const key = getKey(hexKey);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join('.');
}

/** Descifra un valor con formato `iv.tag.ciphertext`. Lanza si está manipulado. */
export function decrypt(payload: string, hexKey: string): string {
  const key = getKey(hexKey);
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Formato de texto cifrado inválido');
  }
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}
