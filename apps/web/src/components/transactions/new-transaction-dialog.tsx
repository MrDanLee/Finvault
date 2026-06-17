'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { createTransaction, getAccounts } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * Diálogo para crear una transacción. Versión inicial: cuenta, tipo, importe y
 * descripción. (El selector de categoría y la fecha se añaden en el commit 56.)
 */
export function NewTransactionDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const accounts = useAsync(getAccounts, []);
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const account = accountId || accounts.data?.[0]?.id;
    if (!account || !amount || !description) return;
    setSubmitting(true);
    try {
      await createTransaction({
        accountId: account,
        type,
        amountCents: Math.round(parseFloat(amount) * 100),
        description,
      });
      setOpen(false);
      setAmount('');
      setDescription('');
      onCreated();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Nueva transacción
      </Button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 text-lg font-semibold">Nueva transacción</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account">Cuenta</Label>
                <select
                  id="account"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  {accounts.data?.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={type === 'EXPENSE' ? 'default' : 'outline'}
                  onClick={() => setType('EXPENSE')}
                  className="flex-1"
                >
                  Gasto
                </Button>
                <Button
                  type="button"
                  variant={type === 'INCOME' ? 'default' : 'outline'}
                  onClick={() => setType('INCOME')}
                  className="flex-1"
                >
                  Ingreso
                </Button>
              </div>
              <div className="space-y-2">
                <Label htmlFor="amount">Importe</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Descripción</Label>
                <Input
                  id="desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
    </>
  );
}
