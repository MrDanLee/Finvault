/**
 * Ejecuta EXPLAIN ANALYZE sobre las consultas más importantes de la app para
 * diagnosticar su plan de ejecución (índices usados, seq scans, tiempos).
 *
 * Uso: npm run db:explain  (desde apps/api)
 */
import { prisma } from '../src/db/prisma.js';

interface PlanRow {
  'QUERY PLAN': string;
}

async function explain(label: string, sql: string, params: unknown[]): Promise<void> {
  const rows = await prisma.$queryRawUnsafe<PlanRow[]>(`EXPLAIN ANALYZE ${sql}`, ...params);
  console.log(`\n=== ${label} ===`);
  console.log(rows.map((r) => r['QUERY PLAN']).join('\n'));
}

async function main(): Promise<void> {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log('No hay usuarios; ejecuta el seed primero.');
    return;
  }
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  await explain(
    'Listado de transacciones (keyset)',
    `SELECT * FROM transactions WHERE "userId" = $1 ORDER BY date DESC, id DESC LIMIT 50`,
    [user.id],
  );

  await explain(
    'Estadísticas por categoría (rango de mes)',
    `SELECT "categoryId", SUM("amountCents") FROM transactions
     WHERE "userId" = $1 AND type = 'EXPENSE' AND date >= $2 GROUP BY "categoryId"`,
    [user.id, monthStart],
  );

  await explain(
    'Notificaciones no leídas',
    `SELECT * FROM notifications WHERE "userId" = $1 AND read = false ORDER BY "createdAt" DESC LIMIT 20`,
    [user.id],
  );

  await prisma.$disconnect();
}

void main();
