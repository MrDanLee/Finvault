/**
 * Utilidades de dinero. El dinero SIEMPRE se maneja en centavos (enteros).
 */

/** Convierte centavos a unidades decimales: 12345 → 123.45 */
export function centsToUnits(cents: number): number {
  return cents / 100;
}

/** Convierte un importe decimal a centavos, redondeando: 123.45 → 12345 */
export function unitsToCents(units: number): number {
  return Math.round(units * 100);
}

/**
 * Formatea un importe en centavos como moneda localizada.
 * @example formatMoney(123456, 'USD', 'es-ES') → '1234,56 US$'
 */
export function formatMoney(cents: number, currency = 'USD', locale = 'es-ES'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(centsToUnits(cents));
}
