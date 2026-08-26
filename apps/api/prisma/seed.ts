import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Categorías predefinidas del sistema (userId = null).
 * Disponibles para todos los usuarios desde el primer día.
 */
const DEFAULT_CATEGORIES = [
  { name: 'Salario', icon: 'briefcase', color: '#22c55e', type: 'INCOME' as const },
  { name: 'Inversiones', icon: 'investments', color: '#10b981', type: 'INCOME' as const },
  { name: 'Comida', icon: 'food', color: '#f97316', type: 'EXPENSE' as const },
  { name: 'Transporte', icon: 'transport', color: '#3b82f6', type: 'EXPENSE' as const },
  { name: 'Salud', icon: 'health', color: '#ef4444', type: 'EXPENSE' as const },
  { name: 'Ocio', icon: 'leisure', color: '#a855f7', type: 'EXPENSE' as const },
  { name: 'Hogar', icon: 'home', color: '#eab308', type: 'EXPENSE' as const },
  { name: 'Otros', icon: 'other', color: '#64748b', type: 'EXPENSE' as const },
];

async function main(): Promise<void> {
  console.warn('🌱 Sembrando base de datos...');

  // 1. Categorías predefinidas (idempotente)
  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { id: `default-${cat.name.toLowerCase()}` },
      update: { icon: cat.icon, color: cat.color },
      create: { id: `default-${cat.name.toLowerCase()}`, isDefault: true, ...cat },
    });
  }
  console.warn(`✅ ${DEFAULT_CATEGORIES.length} categorías predefinidas`);

  // 2. Usuario de prueba con cuentas y transacciones
  const user = await prisma.user.upsert({
    where: { email: 'demo@finvault.dev' },
    update: {},
    create: {
      email: 'demo@finvault.dev',
      name: 'Usuario Demo',
      emailVerified: true,
    },
  });

  const checking = await prisma.account.create({
    data: {
      userId: user.id,
      name: 'Cuenta Corriente',
      type: 'CHECKING',
      balanceCents: 250_000, // $2,500.00
    },
  });

  await prisma.account.create({
    data: {
      userId: user.id,
      name: 'Ahorros',
      type: 'SAVINGS',
      balanceCents: 1_000_000, // $10,000.00
    },
  });

  const comida = await prisma.category.findFirst({ where: { name: 'Comida' } });
  const salario = await prisma.category.findFirst({ where: { name: 'Salario' } });

  await prisma.transaction.createMany({
    data: [
      {
        userId: user.id,
        accountId: checking.id,
        categoryId: salario?.id ?? null,
        type: 'INCOME',
        amountCents: 300_000,
        description: 'Salario mensual',
        date: new Date('2026-06-01'),
      },
      {
        userId: user.id,
        accountId: checking.id,
        categoryId: comida?.id ?? null,
        type: 'EXPENSE',
        amountCents: 4_550,
        description: 'Supermercado',
        date: new Date('2026-06-03'),
      },
    ],
  });

  console.warn(`✅ Usuario demo creado: ${user.email}`);
  console.warn('🌱 Seed completado.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
