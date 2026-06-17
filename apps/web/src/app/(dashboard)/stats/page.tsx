'use client';

import { getByCategory, getMonthly } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MonthlyChart } from '@/components/charts/monthly-chart';
import { CategoryDonut } from '@/components/charts/category-donut';
import { CategoryBar } from '@/components/charts/category-bar';

export default function StatsPage() {
  const monthly = useAsync(() => getMonthly(12), []);
  const byCategory = useAsync(() => getByCategory('EXPENSE'), []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Estadísticas</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Ingresos vs Gastos (12 meses)</CardTitle>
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
          <CardHeader>
            <CardTitle className="text-lg">Gasto por categoría</CardTitle>
          </CardHeader>
          <CardContent>
            {byCategory.data ? (
              <CategoryDonut data={byCategory.data} />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">Cargando…</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Top categorías</CardTitle>
          </CardHeader>
          <CardContent>
            {byCategory.data ? (
              <CategoryBar data={byCategory.data} />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">Cargando…</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
