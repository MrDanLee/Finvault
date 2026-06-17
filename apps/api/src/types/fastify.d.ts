import type { PrismaClient } from '@prisma/client';
import type { Env } from '../config/env.js';

/**
 * Augmentación de tipos de Fastify: lo que decoramos en la instancia y en la
 * petición queda disponible con tipos en todo el proyecto.
 */
declare module 'fastify' {
  interface FastifyInstance {
    env: Env;
    prisma: PrismaClient;
  }

  interface FastifyRequest {
    /** Usuario autenticado, presente tras pasar el middleware `authenticate`. */
    authUser?: {
      id: string;
      email: string;
      role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
    };
  }
}

export {};
