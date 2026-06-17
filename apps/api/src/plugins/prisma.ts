import fp from 'fastify-plugin';
import { prisma } from '../db/prisma.js';

/**
 * Decora la instancia de Fastify con el cliente Prisma y cierra la conexión
 * limpiamente cuando el servidor se apaga.
 */
export const prismaPlugin = fp(async (fastify) => {
  fastify.decorate('prisma', prisma);

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
  });
});
