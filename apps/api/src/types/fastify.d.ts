import type { PrismaClient, Role } from '@prisma/client';
import type { preHandlerHookHandler } from 'fastify';
import type { OAuth2Namespace } from '@fastify/oauth2';
import type { Server as SocketServer } from 'socket.io';
import type { Env } from '../config/env.js';
import type { AccessTokenPayload } from '../services/token.service.js';
import type { AppQueues } from '../plugins/queues.js';
import type { Cache } from '../cache/cache.js';
import type { BillingGateway } from '../services/billing/gateway.js';

/**
 * Augmentación de tipos de Fastify: lo que decoramos en la instancia y en la
 * petición queda disponible con tipos en todo el proyecto.
 */
declare module 'fastify' {
  interface FastifyInstance {
    env: Env;
    prisma: PrismaClient;
    /** Cliente Prisma de solo lectura (réplica, o master si no hay réplica). */
    prismaRead: PrismaClient;
    /** Servidor de WebSockets (Socket.io) para eventos en tiempo real. */
    io: SocketServer;
    /** Colas de trabajos en segundo plano (Bull). */
    queues: AppQueues;
    /** Caché de aplicación (Redis, o en memoria en tests). */
    cache: Cache;
    /** Comprueba directamente la disponibilidad de Redis para readiness. */
    checkRedis: () => Promise<void>;
    /** Gateway de facturación (Stripe), o null si no está configurado. */
    billing: BillingGateway | null;
    /** preHandler que exige un access token válido. */
    authenticate: preHandlerHookHandler;
    /** Genera un preHandler que exige uno de los roles indicados. */
    authorize: (...roles: Role[]) => preHandlerHookHandler;
    /** Espacios OAuth, presentes solo si el proveedor está configurado. */
    googleOAuth2?: OAuth2Namespace;
    githubOAuth2?: OAuth2Namespace;
  }

  interface FastifyRequest {
    /** Usuario autenticado, presente tras pasar el preHandler `authenticate`. */
    authUser?: {
      id: string;
      email: string;
      role: Role;
    };
    /** Cuerpo crudo de la petición (para verificar firmas de webhooks). */
    rawBody?: Buffer;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

export {};
