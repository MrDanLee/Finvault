'use client';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Proveedor de TanStack Query. Centraliza el fetching del cliente: caché,
 * re-fetching en segundo plano (stale-while-revalidate), estados de carga/error
 * e invalidación. Sustituye a los `useEffect + fetch` manuales.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000, // 30s "fresco" antes de revalidar
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
