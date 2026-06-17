'use client';

import Link from 'next/link';
import { getSummary, getTransactions, getBudgets, getMonthly } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { useRealtimeEvent } from '@/lib/realtime';
import { money, date } from '@/lib/format';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { MonthlyChart } from '@/components/charts/lazy';
import { OnboardingChecklist } from '@/components/onboarding/onboarding-checklist';

export default function DashboardPage() {
  const summary = useAsync(getSummary, []);
  const txs = useAsync(() => getTransactions('?limit=5'), []);
  const budgets = useAsync(getBudgets, []);
  const monthly = useAsync(() => getMonthly(6), []);

  // Si llega una transacción nueva (esta u otra pestaña), refrescamos los datos.
  useRealtimeEvent('data:invalidate', ({ resource }) => {
    if (resource === 'transactions' || resource === 'accounts') {
      summary.reload();
      txs.reload();
      budgets.reload();
      monthly.reload();
    }
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <OnboardingChecklist />

      {!summary.data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Saldo total"
            value={summary.data ? money(summary.data.totalBalanceCents) : '—'}
          />
          <StatCard
            title="Ingresos (mes)"
            value={summary.data ? money(summary.data.thisMonth.incomeCents) : '—'}
            hintColor="green"
          />
          <StatCard
            title="Gastos (mes)"
            value={summary.data ? money(summary.data.thisMonth.expenseCents) : '—'}
            hint={
              summary.data
                ? `${summary.data.expenseChangePercent >= 0 ? '+' : ''}${summary.data.expenseChangePercent}% vs mes anterior`
                : undefined
            }
            hintColor={summary.data && summary.data.expenseChangePercent > 0 ? 'red' : 'green'}
          />
          <StatCard
            title="Balance (mes)"
            value={summary.data ? money(summary.data.thisMonth.netCents) : '—'}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Ingresos vs Gastos (6 meses)</CardTitle>
        </CardHeader>
        <CardContent>
          {monthly.data ? (
            <MonthlyChart data={monthly.data} />
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">Cargando…</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Últimas transacciones</CardTitle>
            <Link href="/transactions" className="text-sm text-primary hover:underline">
              Ver todas
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {txs.loading && <p className="text-sm text-muted-foreground">Cargando…</p>}
            {txs.data?.transactions.length === 0 && (
              <p className="text-sm text-muted-foreground">Aún no hay transacciones.</p>
            )}
            {txs.data?.transactions.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between border-b py-2 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium">{t.description}</p>
                  <p className="text-xs text-muted-foreground">{date(t.date)}</p>
                </div>
                <span
                  className={
                    t.type === 'INCOME'
                      ? 'font-medium text-green-600'
                      : 'font-medium text-destructive'
                  }
                >
                  {t.type === 'INCOME' ? '+' : '-'}
                  {money(t.amountCents, t.currency)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Presupuestos</CardTitle>
            <Link href="/budgets" className="text-sm text-primary hover:underline">
              Gestionar
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {budgets.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">No has definido presupuestos.</p>
            )}
            {budgets.data?.slice(0, 5).map((b) => (
              <div key={b.id} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span>
                    {money(b.spentCents)} / {money(b.limitCents)}
                  </span>
                  <span className="text-muted-foreground">{b.percent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted">
                  <div
                    className={
                      b.percent >= 100
                        ? 'h-2 rounded-full bg-destructive'
                        : b.percent >= 80
                          ? 'h-2 rounded-full bg-yellow-500'
                          : 'h-2 rounded-full bg-green-500'
                    }
                    style={{ width: `${Math.min(b.percent, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
