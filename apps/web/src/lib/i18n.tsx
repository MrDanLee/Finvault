'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { formatMoney, formatDate } from '@finvault/shared';

export type Locale = 'es' | 'en';

/**
 * Internacionalización ligera (sin dependencias).
 *
 * Diccionario por idioma + hook `useT()` para traducir, y formateadores de
 * moneda/fecha según el locale activo. El idioma se persiste en localStorage.
 * Demuestra pensar global sin el peso de un router i18n completo.
 */
const MESSAGES: Record<Locale, Record<string, string>> = {
  es: {
    'nav.dashboard': 'Dashboard',
    'nav.transactions': 'Transacciones',
    'nav.accounts': 'Cuentas',
    'nav.budgets': 'Presupuestos',
    'nav.goals': 'Metas',
    'nav.stats': 'Estadísticas',
    'nav.alerts': 'Alertas',
    'nav.billing': 'Facturación',
    'common.loading': 'Cargando…',
    'common.save': 'Guardar',
    'common.cancel': 'Cancelar',
  },
  en: {
    'nav.dashboard': 'Dashboard',
    'nav.transactions': 'Transactions',
    'nav.accounts': 'Accounts',
    'nav.budgets': 'Budgets',
    'nav.goals': 'Goals',
    'nav.stats': 'Statistics',
    'nav.alerts': 'Alerts',
    'nav.billing': 'Billing',
    'common.loading': 'Loading…',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
  },
};

const LOCALE_TAG: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

interface I18nValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: keyof (typeof MESSAGES)['es']) => string;
  money: (cents: number, currency?: string) => string;
  date: (value: string | Date) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('es');

  useEffect(() => {
    const saved = localStorage.getItem('locale');
    if (saved === 'es' || saved === 'en') setLocaleState(saved);
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    localStorage.setItem('locale', l);
    document.documentElement.lang = l;
  }, []);

  const t = useCallback(
    (key: keyof (typeof MESSAGES)['es']) => MESSAGES[locale][key] ?? key,
    [locale],
  );
  const money = useCallback(
    (cents: number, currency = 'USD') => formatMoney(cents, currency, LOCALE_TAG[locale]),
    [locale],
  );
  const date = useCallback(
    (value: string | Date) => formatDate(value, LOCALE_TAG[locale]),
    [locale],
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t, money, date }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n debe usarse dentro de <I18nProvider>');
  return ctx;
}
