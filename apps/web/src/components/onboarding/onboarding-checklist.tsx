'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, X } from 'lucide-react';
import { getAccounts, getTransactions, getBudgets } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Checklist de onboarding para usuarios nuevos. Guía los primeros pasos clave
 * (crear cuenta → primera transacción → primer presupuesto) y muestra progreso.
 * Se oculta solo cuando todo está hecho, o si el usuario lo descarta.
 */
export function OnboardingChecklist() {
  const [dismissed, setDismissed] = useState(false);
  const accounts = useAsync(getAccounts, []);
  const txs = useAsync(() => getTransactions('?limit=1'), []);
  const budgets = useAsync(getBudgets, []);

  // Esperamos a tener datos para no parpadear.
  if (!accounts.data || !txs.data || !budgets.data || dismissed) return null;

  const steps = [
    { done: accounts.data.length > 0, label: 'Crea tu primera cuenta', href: '/accounts' },
    {
      done: txs.data.transactions.length > 0,
      label: 'Registra una transacción',
      href: '/transactions',
    },
    { done: budgets.data.length > 0, label: 'Define un presupuesto', href: '/budgets' },
  ];

  const completed = steps.filter((s) => s.done).length;
  if (completed === steps.length) return null; // onboarding terminado

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base">
          Primeros pasos ({completed}/{steps.length})
        </CardTitle>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Ocultar"
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </CardHeader>
      <CardContent className="space-y-2">
        {steps.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`flex items-center gap-2 text-sm ${s.done ? 'text-muted-foreground line-through' : 'hover:underline'}`}
          >
            {s.done ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <Circle className="h-4 w-4 text-muted-foreground" />
            )}
            {s.label}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
