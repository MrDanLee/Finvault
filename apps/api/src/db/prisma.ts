import { PrismaClient } from '@prisma/client';

/**
 * Cliente Prisma como singleton.
 *
 * En desarrollo, el hot-reload puede crear muchas instancias y agotar el
 * pool de conexiones. Guardamos la instancia en `globalThis` para reutilizarla.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
