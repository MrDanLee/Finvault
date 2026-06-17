import { describe, it, expect } from 'vitest';
import { parseCSV } from './import.service.js';
import { transactionsToCSV } from './export.service.js';
import type { Transaction } from '@prisma/client';

describe('parseCSV', () => {
  it('parsea cabeceras y filas', () => {
    const rows = parseCSV('fecha,importe\n2026-01-01,100');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ fecha: '2026-01-01', importe: '100' });
  });
  it('soporta campos entrecomillados con comas', () => {
    const rows = parseCSV('descripcion,importe\n"Café, con leche",50');
    expect(rows[0]?.descripcion).toBe('Café, con leche');
  });
  it('soporta comillas escapadas', () => {
    const rows = parseCSV('texto\n"dijo ""hola"""');
    expect(rows[0]?.texto).toBe('dijo "hola"');
  });
  it('ignora líneas vacías', () => {
    expect(parseCSV('a,b\n\n1,2\n')).toHaveLength(1);
  });
  it('devuelve vacío si no hay filas de datos', () => {
    expect(parseCSV('solo,cabecera')).toHaveLength(0);
  });
});

function tx(partial: Partial<Transaction>): Transaction {
  return {
    id: 'x',
    userId: 'u',
    accountId: 'a',
    categoryId: null,
    type: 'EXPENSE',
    amountCents: 1234,
    currency: 'USD',
    description: 'Test',
    notes: null,
    date: new Date('2026-06-01'),
    transferId: null,
    createdAt: new Date('2026-06-01'),
    updatedAt: new Date('2026-06-01'),
    ...partial,
  };
}

describe('transactionsToCSV', () => {
  it('genera cabecera y filas', () => {
    const csv = transactionsToCSV([tx({})], new Map());
    const lines = csv.split('\n');
    expect(lines[0]).toContain('Fecha');
    expect(lines[1]).toContain('12.34');
  });
  it('escapa descripciones con comas', () => {
    const csv = transactionsToCSV([tx({ description: 'Café, con leche' })], new Map());
    expect(csv).toContain('"Café, con leche"');
  });
  it('incluye el nombre de categoría', () => {
    const csv = transactionsToCSV([tx({ categoryId: 'c1' })], new Map([['c1', 'Comida']]));
    expect(csv).toContain('Comida');
  });
});
