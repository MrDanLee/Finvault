import type { FastifyPluginAsync } from 'fastify';
import { registerSchema, loginSchema } from '../schemas/auth.js';
import {
  registerUser,
  loginUser,
  toPublicUser,
  EmailAlreadyInUseError,
  InvalidCredentialsError,
} from '../services/auth.service.js';
import {
  signAccessToken,
  issueRefreshToken,
  hashToken,
  rotateRefreshToken,
  InvalidRefreshTokenError,
} from '../services/token.service.js';
import { setRefreshCookie, clearRefreshCookie, REFRESH_COOKIE } from '../plugins/auth.js';

/**
 * Rutas de autenticación.
 *  - POST /auth/register → crea un usuario con contraseña hasheada.
 *  - POST /auth/login    → emite access token (JSON) + refresh token (cookie).
 *  - POST /auth/logout   → revoca el refresh token y borra la cookie.
 */
export const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }

    try {
      const user = await registerUser(fastify.prisma, fastify.env, parsed.data);
      return reply.code(201).send({ user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof EmailAlreadyInUseError) {
        return reply.conflict(err.message);
      }
      throw err;
    }
  });

  fastify.post('/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest('Credenciales inválidas');
    }

    try {
      const user = await loginUser(fastify.prisma, parsed.data);
      const accessToken = signAccessToken(fastify, user);
      const refresh = await issueRefreshToken(fastify.prisma, fastify.env, user.id, {
        userAgent: request.headers['user-agent'],
        ip: request.ip,
      });
      setRefreshCookie(reply, refresh.token, refresh.expiresAt);

      return reply.send({ accessToken, user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof InvalidCredentialsError) {
        return reply.unauthorized(err.message);
      }
      throw err;
    }
  });

  fastify.post('/auth/refresh', async (request, reply) => {
    const signed = request.cookies[REFRESH_COOKIE];
    if (!signed) {
      return reply.unauthorized('No hay refresh token');
    }
    const unsigned = fastify.unsignCookie(signed);
    if (!unsigned.valid || !unsigned.value) {
      return reply.unauthorized('Refresh token inválido');
    }

    try {
      const { userId, refresh } = await rotateRefreshToken(
        fastify.prisma,
        fastify.env,
        unsigned.value,
        { userAgent: request.headers['user-agent'], ip: request.ip },
      );
      const user = await fastify.prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        return reply.unauthorized('Usuario no encontrado');
      }
      setRefreshCookie(reply, refresh.token, refresh.expiresAt);
      return reply.send({ accessToken: signAccessToken(fastify, user), user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof InvalidRefreshTokenError) {
        clearRefreshCookie(reply);
        return reply.unauthorized(err.message);
      }
      throw err;
    }
  });

  fastify.get('/auth/me', { preHandler: fastify.authenticate }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.authUser!.id },
    });
    if (!user) {
      return reply.unauthorized('Usuario no encontrado');
    }
    return reply.send({ user: toPublicUser(user) });
  });

  fastify.post('/auth/logout', async (request, reply) => {
    const signed = request.cookies[REFRESH_COOKIE];
    if (signed) {
      const unsigned = fastify.unsignCookie(signed);
      if (unsigned.valid && unsigned.value) {
        await fastify.prisma.refreshToken.updateMany({
          where: { tokenHash: hashToken(unsigned.value), revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
    clearRefreshCookie(reply);
    return reply.send({ success: true });
  });
};
