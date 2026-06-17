/**
 * Utilidades de fecha basadas en Intl, sin dependencias externas.
 */

/** Formatea una fecha ISO o Date como '17 jun 2026'. */
export function formatDate(date: string | Date, locale = 'es-ES'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** Devuelve el primer día del mes de la fecha dada. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** Devuelve el último día del mes de la fecha dada. */
export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}
