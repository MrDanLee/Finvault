import type { PrismaClient, TransactionType } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import { suggestCategoryId } from './categorization.service.js';

/**
 * Parser CSV minimalista que soporta campos entrecomillados con comas y
 * comillas escapadas (""). Devuelve filas como objetos indexados por cabecera.
 */
export function parseCSV(text: string): Record<string, string>[] {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '');
  if (lines.length < 2) return [];

  const parseLine = (line: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cells.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  };

  const headers = parseLine(lines[0]!).map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = parseLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = (cells[i] ?? '').trim();
    });
    return row;
  });
}

/** Busca un valor de fila probando varias cabeceras posibles. */
function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k]) return row[k];
  }
  return '';
}

export interface ImportResult {
  imported: number;
  skipped: number;
}

/**
 * Importa transacciones desde filas CSV a una cuenta.
 * - Mapea columnas flexibles (fecha/date, importe/amount, descripción/...).
 * - El tipo se toma de la columna `tipo` o, si falta, del signo del importe.
 * - Detecta duplicados (misma fecha + importe + descripción) y los omite.
 * - Categoriza automáticamente por la descripción.
 */
export async function importTransactionsFromCSV(
  prisma: PrismaClient,
  userId: string,
  accountId: string,
  csv: string,
): Promise<ImportResult> {
  const account = await prisma.account.findFirst({ where: { id: accountId, userId } });
  if (!account) {
    throw new NotFoundError('Cuenta no encontrada');
  }

  const rows = parseCSV(csv);
  const existing = await prisma.transaction.findMany({
    where: { userId },
    select: { date: true, amountCents: true, description: true },
  });
  const seen = new Set(
    existing.map((e) => `${e.date.toISOString().slice(0, 10)}|${e.amountCents}|${e.description}`),
  );

  let imported = 0;
  let skipped = 0;
  let balanceDelta = 0;

  for (const row of rows) {
    const rawAmount = pick(row, ['importe', 'amount', 'monto']);
    const amount = parseFloat(rawAmount.replace(',', '.'));
    const description = pick(row, ['descripción', 'descripcion', 'description', 'concepto']);
    const rawDate = pick(row, ['fecha', 'date']);
    if (!description || Number.isNaN(amount) || !rawDate) {
      skipped++;
      continue;
    }

    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) {
      skipped++;
      continue;
    }

    const rawType = pick(row, ['tipo', 'type']).toUpperCase();
    const type: TransactionType =
      rawType === 'INCOME' || rawType === 'EXPENSE' ? rawType : amount >= 0 ? 'INCOME' : 'EXPENSE';
    const amountCents = Math.round(Math.abs(amount) * 100);

    const key = `${date.toISOString().slice(0, 10)}|${amountCents}|${description}`;
    if (seen.has(key)) {
      skipped++;
      continue;
    }
    seen.add(key);

    const categoryId = await suggestCategoryId(prisma, userId, description);
    await prisma.transaction.create({
      data: {
        userId,
        accountId,
        categoryId,
        type,
        amountCents,
        currency: account.currency,
        description,
        date,
      },
    });
    balanceDelta += type === 'INCOME' ? amountCents : -amountCents;
    imported++;
  }

  if (balanceDelta !== 0) {
    await prisma.account.update({
      where: { id: accountId },
      data: { balanceCents: { increment: balanceDelta } },
    });
  }

  return { imported, skipped };
}
