import { cn } from '@/lib/utils';

/**
 * Bloque "esqueleto" animado para estados de carga. Mejor que un spinner: el
 * usuario percibe la forma del contenido que viene (perceived performance) y
 * evita saltos de layout (CLS).
 */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} aria-hidden />;
}
