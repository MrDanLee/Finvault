'use client';

import { useState } from 'react';
import { Plus, Target, Check } from 'lucide-react';
import { getGoals, createGoal, contributeGoal } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { money } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function GoalsPage() {
  const goals = useAsync(getGoals, []);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (!name || !target) return;
    setSubmitting(true);
    try {
      await createGoal({
        name,
        targetCents: Math.round(parseFloat(target) * 100),
        ...(targetDate ? { targetDate: new Date(targetDate).toISOString() } : {}),
      });
      setOpen(false);
      setName('');
      setTarget('');
      setTargetDate('');
      goals.reload();
    } finally {
      setSubmitting(false);
    }
  }

  async function contribute(id: string) {
    const value = window.prompt('¿Cuánto quieres aportar?');
    if (!value) return;
    await contributeGoal(id, Math.round(parseFloat(value) * 100));
    goals.reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Metas de ahorro</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Nueva meta
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {goals.data?.map((g) => (
          <Card key={g.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">{g.name}</CardTitle>
              {g.completed ? (
                <Check className="h-5 w-5 text-green-600" />
              ) : (
                <Target className="h-5 w-5 text-muted-foreground" />
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-muted">
                <div
                  className="h-2.5 rounded-full bg-primary"
                  style={{ width: `${Math.min(g.percent, 100)}%` }}
                />
              </div>
              <p className="text-sm">
                {money(g.currentCents)} de {money(g.targetCents)} ({g.percent}%)
              </p>
              {!g.completed && g.suggestedMonthlyCents > 0 && (
                <p className="text-xs text-muted-foreground">
                  Sugerido: {money(g.suggestedMonthlyCents)}/mes
                </p>
              )}
              {!g.completed && (
                <Button size="sm" variant="outline" onClick={() => void contribute(g.id)}>
                  Aportar
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
        {goals.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Crea una meta para empezar a ahorrar.</p>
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
            <h2 className="mb-4 text-lg font-semibold">Nueva meta</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="target">Objetivo</Label>
                <Input
                  id="target"
                  type="number"
                  step="0.01"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="targetDate">Fecha objetivo (opcional)</Label>
                <Input
                  id="targetDate"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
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
