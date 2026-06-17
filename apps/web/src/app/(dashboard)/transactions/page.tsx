'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Transaction } from '@finvault/shared';
import { getTransactions } from '@/lib/api/finance';
import { money, date } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { NewTransactionDialog } from '@/components/transactions/new-transaction-dialog';

type TypeFilter = '' | 'INCOME' | 'EXPENSE' | 'TRANSFER';

export default function TransactionsPage() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TypeFilter>('');

  const buildQuery = useCallback(
    (nextCursor?: string) => {
      const params = new URLSearchParams({ limit: '20' });
      if (type) params.set('type', type);
      if (search) params.set('search', search);
      if (nextCursor) params.set('cursor', nextCursor);
      return `?${params.toString()}`;
    },
    [type, search],
  );

  const load = useCallback(
    async (reset: boolean) => {
      setLoading(true);
      try {
        const res = await getTransactions(buildQuery(reset ? undefined : (cursor ?? undefined)));
        setItems((prev) => (reset ? res.transactions : [...prev, ...res.transactions]));
        setCursor(res.nextCursor);
        setHasMore(res.nextCursor !== null);
      } finally {
        setLoading(false);
      }
    },
    [buildQuery, cursor],
  );

  // Recarga al cambiar filtros (con debounce de búsqueda).
  useEffect(() => {
    const t = setTimeout(() => void load(true), 300);
    return () => clearTimeout(t);
  }, [type, search]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Transacciones</h1>
        <NewTransactionDialog
          onCreated={() => void load(true)}
          onMutate={(temp) => setItems((prev) => [{ ...temp } as Transaction, ...prev])}
          onError={(tempId) => setItems((prev) => prev.filter((t) => t.id !== tempId))}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Buscar…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <div className="flex gap-1">
          {(['', 'INCOME', 'EXPENSE'] as const).map((t) => (
            <Button
              key={t || 'all'}
              variant={type === t ? 'default' : 'outline'}
              size="sm"
              onClick={() => setType(t)}
            >
              {t === '' ? 'Todas' : t === 'INCOME' ? 'Ingresos' : 'Gastos'}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {items.length === 0 && !loading && (
            <p className="p-6 text-center text-sm text-muted-foreground">No hay transacciones.</p>
          )}
          <ul className="divide-y">
            {items.map((t) => (
              <li key={t.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{t.description}</p>
                  <p className="text-xs text-muted-foreground">{date(t.date)}</p>
                </div>
                <span
                  className={
                    t.type === 'INCOME'
                      ? 'font-medium text-green-600'
                      : t.type === 'EXPENSE'
                        ? 'font-medium text-destructive'
                        : 'font-medium text-muted-foreground'
                  }
                >
                  {t.type === 'INCOME' ? '+' : t.type === 'EXPENSE' ? '-' : ''}
                  {money(t.amountCents, t.currency)}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {hasMore && (
        <div className="flex justify-center">
          <Button variant="outline" disabled={loading} onClick={() => void load(false)}>
            {loading ? 'Cargando…' : 'Cargar más'}
          </Button>
        </div>
      )}
    </div>
  );
}
