/**
 * Constantes globales de la aplicación.
 */

export const APP_NAME = 'FinVault';

export const SUPPORTED_CURRENCIES = ['USD', 'EUR', 'MXN', 'GBP'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_CURRENCY: SupportedCurrency = 'USD';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
