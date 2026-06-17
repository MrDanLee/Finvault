'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { getBudgets, getCategories, createBudget } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { money } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';

function barColor(percent: number): string {
  if (percent >= 100) return 'bg-destructive';
  if (percent >= 80) return 'bg-yellow-500';
  return 'bg-green-500';
}

export default function BudgetsPage() {
  const budgets = useAsync(getBudgets, []);
  const categories = useAsync(getCategories, []);
  const [open, setOpen] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [limit, setLimit] = useState('');
  const [period, setPeriod] = useState<'WEEKLY' | 'MONTHLY' | 'YEARLY'>('MONTHLY');
  const [submitting, setSubmitting] = useState(false);

  const expenseCategories = (categories.data ?? []).filter((c) => c.type === 'EXPENSE');
  const nameById = new Map((categories.data ?? []).map((c) => [c.id, c.name]));

  async function submit() {
    const cat = categoryId || expenseCategories[0]?.id;
    if (!cat || !limit) return;
    setSubmitting(true);
    try {
      await createBudget({
        categoryId: cat,
        limitCents: Math.round(parseFloat(limit) * 100),
        period,
      });
      setOpen(false);
      setLimit('');
      budgets.reload();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Presupuestos</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Nuevo presupuesto
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {budgets.data?.map((b) => (
          <Card key={b.id}>
            <CardContent className="space-y-2 pt-6">
              <div className="flex items-center justify-between">
                <span className="font-medium">{nameById.get(b.categoryId) ?? 'Categoría'}</span>
                <span className="text-xs uppercase text-muted-foreground">{b.period}</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-muted">
                <div
                  className={`h-2.5 rounded-full ${barColor(b.percent)}`}
                  style={{ width: `${Math.min(b.percent, 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-sm">
                <span>
                  {money(b.spentCents)} de {money(b.limitCents)}
                </span>
                <span
                  className={b.remainingCents < 0 ? 'text-destructive' : 'text-muted-foreground'}
                >
                  {b.remainingCents < 0 ? 'Excedido ' : 'Quedan '}
                  {money(Math.abs(b.remainingCents))}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
        {budgets.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Define un presupuesto por categoría.</p>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 text-lg font-semibold">Nuevo presupuesto</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cat">Categoría</Label>
                <select
                  id="cat"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="limit">Límite</Label>
                <Input
                  id="limit"
                  type="number"
                  step="0.01"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="period">Periodo</Label>
                <select
                  id="period"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as typeof period)}
                >
                  <option value="WEEKLY">Semanal</option>
                  <option value="MONTHLY">Mensual</option>
                  <option value="YEARLY">Anual</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={() => void submit()} disabled={submitting}>
                  {submitting ? 'Guardando…' : 'Crear'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
