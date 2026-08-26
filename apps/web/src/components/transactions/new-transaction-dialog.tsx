'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createTransaction, getAccounts, getCategories } from '@/lib/api/finance';
import { useAsync } from '@/hooks/use-async';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CategoryIcon } from '@/components/categories/category-icon';
import { cn } from '@/lib/utils';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Diálogo para crear una transacción: cuenta, tipo, importe (en moneda, se
 * convierte a centavos), categoría (filtrada por tipo), descripción y fecha.
 * Si no se elige categoría, el backend intenta deducirla por la descripción.
 */
interface NewTransactionDialogProps {
  onCreated: () => void;
  /** Optimistic UI: se llama con un id temporal y los datos antes de la API. */
  onMutate?: (temp: {
    id: string;
    type: 'INCOME' | 'EXPENSE';
    amountCents: number;
    description: string;
    date: string;
    currency: string;
  }) => void;
  /** Rollback: se llama si la API falla, con el id temporal a revertir. */
  onError?: (tempId: string) => void;
}

export function NewTransactionDialog({ onCreated, onMutate, onError }: NewTransactionDialogProps) {
  const [open, setOpen] = useState(false);
  const accounts = useAsync(getAccounts, []);
  const categories = useAsync(getCategories, []);
  const [accountId, setAccountId] = useState('');
  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [txDate, setTxDate] = useState(today());
  const [submitting, setSubmitting] = useState(false);

  const visibleCategories = (categories.data ?? []).filter((c) => c.type === type);
  const selectedCategory = visibleCategories.find((category) => category.id === categoryId);

  async function submit() {
    const account = accountId || accounts.data?.[0]?.id;
    if (!account || !amount || !description) return;
    setSubmitting(true);
    const amountCents = Math.round(parseFloat(amount) * 100);
    const isoDate = new Date(txDate).toISOString();
    // Optimistic UI: mostramos la transacción YA, sin esperar al servidor.
    const tempId = `temp_${Date.now()}`;
    onMutate?.({ id: tempId, type, amountCents, description, date: isoDate, currency: 'USD' });
    setOpen(false);
    const snapshot = { amount, description, categoryId };
    setAmount('');
    setDescription('');
    setCategoryId('');
    try {
      await createTransaction({
        accountId: account,
        type,
        amountCents,
        description: snapshot.description,
        ...(snapshot.categoryId ? { categoryId: snapshot.categoryId } : {}),
        date: isoDate,
      });
      toast.success('Transacción creada');
      onCreated();
    } catch {
      // Rollback: revertimos la inserción optimista.
      onError?.(tempId);
      toast.error('No se pudo crear la transacción');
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
                <Label htmlFor="category">Categoría (opcional)</Label>
                <div className="relative">
                  {selectedCategory && (
                    <CategoryIcon
                      icon={selectedCategory.icon}
                      className="pointer-events-none absolute left-3 top-3 text-muted-foreground"
                    />
                  )}
                  <select
                    id="category"
                    className={cn(
                      'h-10 w-full rounded-md border border-input bg-background px-3 text-sm',
                      selectedCategory && 'pl-10',
                    )}
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    <option value="">Automática</option>
                    {visibleCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="desc">Descripción</Label>
                <Input
                  id="desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">Fecha</Label>
                <Input
                  id="date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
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
