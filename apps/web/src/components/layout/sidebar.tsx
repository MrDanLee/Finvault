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
import { useI18n } from '@/lib/i18n';
import { FinVaultLogo } from '@/components/brand/finvault-logo';

const NAV_ITEMS = [
  { href: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard },
  { href: '/transactions', key: 'nav.transactions', icon: ArrowLeftRight },
  { href: '/accounts', key: 'nav.accounts', icon: Wallet },
  { href: '/budgets', key: 'nav.budgets', icon: PiggyBank },
  { href: '/goals', key: 'nav.goals', icon: Target },
  { href: '/stats', key: 'nav.stats', icon: BarChart3 },
  { href: '/alerts', key: 'nav.alerts', icon: BellRing },
  { href: '/billing', key: 'nav.billing', icon: CreditCard },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { t } = useI18n();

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
      <div className="flex h-16 items-center border-b px-6">
        <FinVaultLogo className="text-lg" />
      </div>
      <nav aria-label="Navegación principal" className="flex-1 space-y-1 p-4">
        {NAV_ITEMS.map(({ href, key, icon: Icon }) => {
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
              {t(key)}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
