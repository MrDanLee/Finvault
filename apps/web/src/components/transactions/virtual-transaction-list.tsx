'use client';

import { List, type RowComponentProps } from 'react-window';
import type { Transaction } from '@finvault/shared';
import { money, date } from '@/lib/format';

const ROW_HEIGHT = 64;

/**
 * Lista virtualizada de transacciones.
 *
 * Aunque haya 10.000 transacciones, solo se renderizan en el DOM las ~visibles
 * en pantalla; al hacer scroll se reciclan. Esto mantiene 60fps en vez de
 * congelar el navegador montando miles de nodos.
 */
function Row({ index, style, items }: RowComponentProps<{ items: Transaction[] }>) {
  const t = items[index];
  if (!t) return null;
  return (
    <div style={style} className="flex items-center justify-between border-b px-4">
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
    </div>
  );
}

export function VirtualTransactionList({ items }: { items: Transaction[] }) {
  const height = Math.min(items.length * ROW_HEIGHT, 560);
  return (
    <List
      style={{ height }}
      rowCount={items.length}
      rowHeight={ROW_HEIGHT}
      rowComponent={Row}
      rowProps={{ items }}
    />
  );
}
