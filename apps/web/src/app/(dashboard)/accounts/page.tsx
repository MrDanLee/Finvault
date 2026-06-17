'use client';

import { useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAccounts, createAccount } from '@/lib/api/finance';
import { money } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const ACCOUNT_TYPES = [
  { value: 'CHECKING', label: 'Corriente' },
  { value: 'SAVINGS', label: 'Ahorro' },
  { value: 'INVESTMENT', label: 'Inversión' },
  { value: 'CREDIT_CARD', label: 'Tarjeta de crédito' },
  { value: 'CASH', label: 'Efectivo' },
];

export default function AccountsPage() {
  const queryClient = useQueryClient();
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: getAccounts });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState('CHECKING');
  const [balance, setBalance] = useState('');

  const createMutation = useMutation({
    mutationFn: createAccount,
    onSuccess: () => {
      // Invalida la caché de cuentas → React Query las vuelve a pedir.
      void queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setOpen(false);
      setName('');
      setBalance('');
    },
  });

  function submit() {
    if (!name) return;
    createMutation.mutate({
      name,
      type,
      balanceCents: Math.round(parseFloat(balance || '0') * 100),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Cuentas</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Nueva cuenta
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accounts.data?.map((a) => (
          <Card key={a.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base">{a.name}</CardTitle>
              <Wallet className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{money(a.balanceCents, a.currency)}</p>
              <p className="text-xs uppercase text-muted-foreground">{a.type}</p>
            </CardContent>
          </Card>
        ))}
        {accounts.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Crea tu primera cuenta para empezar.</p>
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
            <h2 className="mb-4 text-lg font-semibold">Nueva cuenta</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="type">Tipo</Label>
                <select
                  id="type"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="balance">Saldo inicial</Label>
                <Input
                  id="balance"
                  type="number"
                  step="0.01"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={submit} disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Guardando…' : 'Crear'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
