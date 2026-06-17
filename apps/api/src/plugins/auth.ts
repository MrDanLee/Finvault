import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import cookie from '@fastify/cookie';
import type { FastifyReply } from 'fastify';

/** Nombre de la cookie que transporta el refresh token. */
export const REFRESH_COOKIE = 'finvault_rt';

/** Opciones base de la cookie de refresh (httpOnly, no accesible por JS). */
export function refreshCookieOptions(env: { NODE_ENV: string }, expiresAt: Date) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/auth',
    signed: true,
    expires: expiresAt,
  };
}

/** Escribe la cookie de refresh en la respuesta. */
export function setRefreshCookie(reply: FastifyReply, token: string, expiresAt: Date): void {
  reply.setCookie(REFRESH_COOKIE, token, refreshCookieOptions(reply.server.env, expiresAt));
}

/** Borra la cookie de refresh (logout). */
export function clearRefreshCookie(reply: FastifyReply): void {
  reply.clearCookie(REFRESH_COOKIE, { path: '/auth' });
}

/**
 * Registra @fastify/jwt (access tokens) y @fastify/cookie (refresh token).
 */
export const authPlugin = fp(async (fastify) => {
  await fastify.register(cookie, {
    secret: fastify.env.COOKIE_SECRET,
  });

  await fastify.register(jwt, {
    secret: fastify.env.JWT_ACCESS_SECRET,
  });

  /**
   * preHandler de autenticación: exige un access token válido en la cabecera
   * `Authorization: Bearer <token>` y expone el usuario en `request.authUser`.
   */
  fastify.decorate('authenticate', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.unauthorized('Token inválido o ausente');
    }
    request.authUser = {
      id: request.user.sub,
      email: request.user.email,
      role: request.user.role,
    };
  });
});
