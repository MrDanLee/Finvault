'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { getAccounts } from '@/lib/api/finance';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  PiggyBank,
  Target,
  BarChart3,
  BellRing,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transactions', label: 'Transacciones', icon: ArrowLeftRight },
  { href: '/accounts', label: 'Cuentas', icon: Wallet },
  { href: '/budgets', label: 'Presupuestos', icon: PiggyBank },
  { href: '/goals', label: 'Metas', icon: Target },
  { href: '/stats', label: 'Estadísticas', icon: BarChart3 },
  { href: '/alerts', label: 'Alertas', icon: BellRing },
  { href: '/billing', label: 'Facturación', icon: CreditCard },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  // Prefetch de DATOS al pasar el ratón: cuando el usuario "apunta" a una
  // sección, precargamos su query para que al hacer click ya esté lista.
  // (Next.js ya prefetchea el JS de la ruta; esto adelanta también los datos.)
  function prefetch(href: string) {
    if (href === '/accounts') {
      void queryClient.prefetchQuery({ queryKey: ['accounts'], queryFn: getAccounts });
    }
  }

  return (
    <aside className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col">
      <div className="flex h-16 items-center gap-2 border-b px-6 text-lg font-bold">
        <span aria-hidden>🏦</span>
        <span>FinVault</span>
      </div>
      <nav aria-label="Navegación principal" className="flex-1 space-y-1 p-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onMouseEnter={() => prefetch(href)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
