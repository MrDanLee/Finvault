import { PrismaClient } from '@prisma/client';

/**
 * Clientes Prisma como singletons.
 *
 * - `prisma`  → cliente principal (lecturas y ESCRITURAS) contra el master.
 * - `prismaRead` → cliente de SOLO LECTURA contra una réplica, si está
 *   configurada (`DATABASE_REPLICA_URL`). Distribuye la carga de queries de
 *   lectura pesadas (analíticas) fuera del master. Si no hay réplica, apunta al
 *   master (mismo cliente), así el código funciona igual en local.
 *
 * Importante: una réplica tiene *replication lag* (consistencia eventual). Por
 * eso solo se usa para lecturas que toleran datos unos ms desfasados (stats),
 * nunca para leer justo después de escribir.
 *
 * En desarrollo guardamos las instancias en `globalThis` para que el hot-reload
 * no agote el pool de conexiones.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaRead: PrismaClient | undefined;
};

function createClient(url?: string): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
    ...(url ? { datasources: { db: { url } } } : {}),
  });
}

export const prisma = globalForPrisma.prisma ?? createClient();

const replicaUrl = process.env.DATABASE_REPLICA_URL;
export const prismaRead =
  globalForPrisma.prismaRead ?? (replicaUrl ? createClient(replicaUrl) : prisma);

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaRead = prismaRead;
}
