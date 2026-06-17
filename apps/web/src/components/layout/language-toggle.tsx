'use client';

import { useI18n } from '@/lib/i18n';
import { Button } from '@/components/ui/button';

/** Cambia el idioma de la interfaz (ES / EN). */
export function LanguageToggle() {
  const { locale, setLocale } = useI18n();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Cambiar idioma"
      onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
    >
      <span className="text-xs font-semibold uppercase">{locale}</span>
    </Button>
  );
}
