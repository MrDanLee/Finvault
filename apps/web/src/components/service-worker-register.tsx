'use client';

import { useEffect } from 'react';

/**
 * Registra el Service Worker en producción para habilitar el modo offline.
 * No renderiza nada. En desarrollo se omite para no cachear durante el trabajo.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    const onLoad = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    };
    window.addEventListener('load', onLoad);
    return () => window.removeEventListener('load', onLoad);
  }, []);

  return null;
}
