import fp from 'fastify-plugin';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';

/**
 * Cabeceras de seguridad HTTP y política CORS.
 *
 * - CORS: solo permite el origen de la web y habilita el envío de cookies
 *   (necesario para el refresh token httpOnly).
 * - Helmet: añade cabeceras defensivas (HSTS, X-Content-Type-Options,
 *   X-Frame-Options, etc.) contra XSS, clickjacking y sniffing.
 */
export const securityPlugin = fp(async (fastify) => {
  await fastify.register(cors, {
    origin: [fastify.env.WEB_URL],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await fastify.register(helmet, {
    // La API sirve JSON, no HTML: una CSP estricta evita usos indebidos.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31_536_000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: 'no-referrer' },
  });
});
