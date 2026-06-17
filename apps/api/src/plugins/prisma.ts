import fp from 'fastify-plugin';
import { prisma, prismaRead } from '../db/prisma.js';

/**
 * Decora la instancia con los clientes Prisma:
 *  - `prisma`     → lecturas y escrituras (master).
 *  - `prismaRead` → lecturas en réplica (o master si no hay réplica).
 * Cierra las conexiones al apagar el servidor.
 */
export const prismaPlugin = fp(async (fastify) => {
  fastify.decorate('prisma', prisma);
  fastify.decorate('prismaRead', prismaRead);

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
    if (prismaRead !== prisma) await prismaRead.$disconnect();
  });
});
