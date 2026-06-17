import type { FastifyPluginAsync } from 'fastify';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../schemas/auth.js';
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
import {
  createVerificationToken,
  consumeVerificationToken,
  InvalidVerificationTokenError,
} from '../services/verification.service.js';
import { sendMail, buildVerificationEmail, buildPasswordResetEmail } from '../services/mailer.js';
import { hashPassword } from '../services/password.js';
import { recordAudit, AuditAction } from '../services/audit.service.js';
import { z } from 'zod';

/**
 * Rutas de autenticación.
 *  - POST /auth/register → crea un usuario con contraseña hasheada.
 *  - POST /auth/login    → emite access token (JSON) + refresh token (cookie).
 *  - POST /auth/logout   → revoca el refresh token y borra la cookie.
 */
export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // Límite estricto contra fuerza bruta / abuso en rutas sensibles.
  const strictLimit = { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } };

  fastify.post('/auth/register', strictLimit, async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }

    try {
      const user = await registerUser(fastify.prisma, fastify.env, parsed.data);
      await recordAudit(fastify.prisma, fastify.log, {
        userId: user.id,
        action: AuditAction.USER_REGISTERED,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });

      // Enviar email de verificación (en dev solo se registra el enlace).
      const token = await createVerificationToken(fastify.prisma, user.id, 'EMAIL_VERIFICATION');
      await sendMail(fastify.log, fastify.env, {
        to: user.email,
        subject: 'Verifica tu email · FinVault',
        html: buildVerificationEmail(fastify.env.WEB_URL, token),
      });

      return reply.code(201).send({ user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof EmailAlreadyInUseError) {
        return reply.conflict(err.message);
      }
      throw err;
    }
  });

  fastify.post('/auth/login', strictLimit, async (request, reply) => {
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
      await recordAudit(fastify.prisma, fastify.log, {
        userId: user.id,
        action: AuditAction.LOGIN_SUCCESS,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.send({ accessToken, user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof InvalidCredentialsError) {
        await recordAudit(fastify.prisma, fastify.log, {
          action: AuditAction.LOGIN_FAILED,
          metadata: { email: parsed.data.email },
          ip: request.ip,
          userAgent: request.headers['user-agent'],
        });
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

  fastify.post('/auth/verify-email', async (request, reply) => {
    const parsed = z.object({ token: z.string().min(1) }).safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest('Token requerido');
    }
    try {
      const userId = await consumeVerificationToken(
        fastify.prisma,
        parsed.data.token,
        'EMAIL_VERIFICATION',
      );
      await fastify.prisma.user.update({
        where: { id: userId },
        data: { emailVerified: true },
      });
      return reply.send({ success: true });
    } catch (err) {
      if (err instanceof InvalidVerificationTokenError) {
        return reply.badRequest(err.message);
      }
      throw err;
    }
  });

  fastify.post(
    '/auth/verify-email/resend',
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      const user = await fastify.prisma.user.findUnique({ where: { id: request.authUser!.id } });
      if (!user) {
        return reply.unauthorized();
      }
      if (user.emailVerified) {
        return reply.send({ success: true, alreadyVerified: true });
      }
      const token = await createVerificationToken(fastify.prisma, user.id, 'EMAIL_VERIFICATION');
      await sendMail(fastify.log, fastify.env, {
        to: user.email,
        subject: 'Verifica tu email · FinVault',
        html: buildVerificationEmail(fastify.env.WEB_URL, token),
      });
      return reply.send({ success: true });
    },
  );

  fastify.post('/auth/forgot-password', strictLimit, async (request, reply) => {
    const parsed = forgotPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest('Email inválido');
    }

    const user = await fastify.prisma.user.findUnique({ where: { email: parsed.data.email } });
    // Respondemos siempre igual para no revelar si el email existe.
    if (user) {
      const token = await createVerificationToken(fastify.prisma, user.id, 'PASSWORD_RESET');
      await sendMail(fastify.log, fastify.env, {
        to: user.email,
        subject: 'Restablece tu contraseña · FinVault',
        html: buildPasswordResetEmail(fastify.env.WEB_URL, token),
      });
    }
    return reply.send({ success: true });
  });

  fastify.post('/auth/reset-password', async (request, reply) => {
    const parsed = resetPasswordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }

    try {
      const userId = await consumeVerificationToken(
        fastify.prisma,
        parsed.data.token,
        'PASSWORD_RESET',
      );
      const passwordHash = await hashPassword(parsed.data.password, fastify.env.BCRYPT_ROUNDS);
      await fastify.prisma.$transaction([
        fastify.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
        // Por seguridad, invalidamos todas las sesiones activas.
        fastify.prisma.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      await recordAudit(fastify.prisma, fastify.log, {
        userId,
        action: AuditAction.PASSWORD_RESET,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });
      return reply.send({ success: true });
    } catch (err) {
      if (err instanceof InvalidVerificationTokenError) {
        return reply.badRequest(err.message);
      }
      throw err;
    }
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
    await recordAudit(fastify.prisma, fastify.log, {
      action: AuditAction.LOGOUT,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
    return reply.send({ success: true });
  });
};
