import { formatMoney as sharedFormatMoney, formatDate as sharedFormatDate } from '@finvault/shared';

/** Formatea centavos como moneda en español por defecto. */
export function money(cents: number, currency = 'USD'): string {
  return sharedFormatMoney(cents, currency, 'es-ES');
}

export function date(value: string | Date): string {
  return sharedFormatDate(value, 'es-ES');
}
