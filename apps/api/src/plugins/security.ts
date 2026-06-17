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
    // La API sirve JSON, no HTML: una CSP mínima ("nada permitido") evita que la
    // respuesta se use para inyectar/ejecutar recursos.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        scriptSrc: ["'none'"],
        styleSrc: ["'none'"],
        imgSrc: ["'none'"],
        connectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31_536_000,
      includeSubDomains: true,
      preload: true,
    },
    // Aísla el documento y bloquea recursos cross-origin (Spectre / leaks).
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    // Desactiva APIs potentes del navegador que la API no necesita.
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    xDnsPrefetchControl: { allow: false },
  });

  // Permissions-Policy: niega cámara, micrófono y geolocalización por defecto.
  fastify.addHook('onSend', (_request, reply, payload, done) => {
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    done(null, payload);
  });
});
