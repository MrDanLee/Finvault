'use client';

import dynamic from 'next/dynamic';

/**
 * Versiones cargadas de forma diferida (code splitting) de las gráficas.
 *
 * Recharts es pesado (~100kB). Con `next/dynamic` su código solo se descarga
 * cuando una página que lo usa se renderiza, no en el bundle inicial. `ssr:false`
 * evita renderizarlas en el servidor (dependen del tamaño del contenedor).
 */
const Skeleton = () => (
  <div className="h-64 w-full animate-pulse rounded-md bg-muted" aria-hidden />
);

export const MonthlyChart = dynamic(() => import('./monthly-chart').then((m) => m.MonthlyChart), {
  ssr: false,
  loading: Skeleton,
});

export const CategoryDonut = dynamic(
  () => import('./category-donut').then((m) => m.CategoryDonut),
  { ssr: false, loading: Skeleton },
);

export const CategoryBar = dynamic(() => import('./category-bar').then((m) => m.CategoryBar), {
  ssr: false,
  loading: Skeleton,
});
