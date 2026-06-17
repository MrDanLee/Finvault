import { describe, it, expect } from 'vitest';
import { matchCategoryName } from './categorization.service.js';

describe('matchCategoryName', () => {
  it('detecta Transporte por palabra clave', () => {
    expect(matchCategoryName('Pago a Uber Trip')).toBe('Transporte');
  });
  it('detecta Comida', () => {
    expect(matchCategoryName('Compra en el mercado central')).toBe('Comida');
  });
  it('detecta Ocio (Netflix)', () => {
    expect(matchCategoryName('Suscripción Netflix')).toBe('Ocio');
  });
  it('es insensible a mayúsculas', () => {
    expect(matchCategoryName('SPOTIFY premium')).toBe('Ocio');
  });
  it('devuelve null si no hay coincidencia', () => {
    expect(matchCategoryName('Transferencia a Juan')).toBeNull();
  });
});
