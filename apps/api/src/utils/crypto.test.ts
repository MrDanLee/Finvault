import { describe, it, expect } from 'vitest';
import { encrypt, decrypt } from './crypto.js';

const KEY = 'a'.repeat(64); // 32 bytes en hex

describe('crypto AES-256-GCM', () => {
  it('cifra y descifra (round-trip)', () => {
    const secret = 'Número de cuenta: 1234-5678-9012';
    const encrypted = encrypt(secret, KEY);
    expect(encrypted).not.toContain(secret);
    expect(decrypt(encrypted, KEY)).toBe(secret);
  });

  it('produce textos cifrados distintos para el mismo input (IV aleatorio)', () => {
    expect(encrypt('hola', KEY)).not.toBe(encrypt('hola', KEY));
  });

  it('falla si el texto cifrado fue manipulado', () => {
    const encrypted = encrypt('dato', KEY);
    const [iv, tag] = encrypted.split('.');
    const tampered = [iv, tag, Buffer.from('otro').toString('base64')].join('.');
    expect(() => decrypt(tampered, KEY)).toThrow();
  });

  it('rechaza claves de tamaño incorrecto', () => {
    expect(() => encrypt('x', 'corta')).toThrow();
  });
});
