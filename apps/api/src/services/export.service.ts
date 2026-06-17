import PDFDocument from 'pdfkit';
import type { Transaction } from '@prisma/client';
import { formatMoney, formatDate } from '@finvault/shared';

/** Escapa un campo para CSV (comillas y comas). */
function csvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Convierte transacciones a CSV (apto para Excel). */
export function transactionsToCSV(
  transactions: Transaction[],
  categoryNames: Map<string, string>,
): string {
  const header = ['Fecha', 'Tipo', 'Importe', 'Moneda', 'Categoría', 'Descripción'];
  const rows = transactions.map((t) =>
    [
      formatDate(t.date),
      t.type,
      (t.amountCents / 100).toFixed(2),
      t.currency,
      t.categoryId ? (categoryNames.get(t.categoryId) ?? '') : '',
      t.description,
    ]
      .map((c) => csvCell(String(c)))
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

/** Genera un PDF con el listado de transacciones y devuelve su Buffer. */
export function transactionsToPDF(
  transactions: Transaction[],
  categoryNames: Map<string, string>,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).text('FinVault · Transacciones', { align: 'center' });
    doc.moveDown();
    doc
      .fontSize(10)
      .fillColor('#666')
      .text(`Generado: ${formatDate(new Date())}`);
    doc.moveDown();

    doc.fillColor('#000').fontSize(11);
    for (const t of transactions) {
      const sign = t.type === 'INCOME' ? '+' : t.type === 'EXPENSE' ? '-' : '';
      const cat = t.categoryId ? (categoryNames.get(t.categoryId) ?? '') : '';
      doc.text(
        `${formatDate(t.date)}  ·  ${t.description}${cat ? `  (${cat})` : ''}  ·  ${sign}${formatMoney(t.amountCents, t.currency)}`,
      );
    }

    doc.end();
  });
}
