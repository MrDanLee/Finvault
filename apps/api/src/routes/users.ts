import type { FastifyPluginAsync } from 'fastify';
import { updateProfileSchema, changePasswordSchema } from '../schemas/auth.js';
import { toPublicUser } from '../services/auth.service.js';
import { hashPassword, verifyPassword } from '../services/password.js';

/**
 * Rutas del propio usuario (perfil). Todas requieren autenticación.
 *  - PATCH /users/me            → actualizar nombre / avatar.
 *  - POST  /users/me/password   → cambiar contraseña.
 */
export const userRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.patch('/users/me', { preHandler: fastify.authenticate }, async (request, reply) => {
    const parsed = updateProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }

    const user = await fastify.prisma.user.update({
      where: { id: request.authUser!.id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.avatarUrl !== undefined ? { avatarUrl: parsed.data.avatarUrl } : {}),
      },
    });
    return reply.send({ user: toPublicUser(user) });
  });

  fastify.post(
    '/users/me/password',
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      const parsed = changePasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
      }

      const user = await fastify.prisma.user.findUnique({ where: { id: request.authUser!.id } });
      if (!user?.passwordHash) {
        return reply.badRequest('La cuenta no tiene contraseña (usa login social)');
      }

      const ok = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
      if (!ok) {
        return reply.unauthorized('La contraseña actual no es correcta');
      }

      const passwordHash = await hashPassword(parsed.data.newPassword, fastify.env.BCRYPT_ROUNDS);
      await fastify.prisma.$transaction([
        fastify.prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
        // Cerrar el resto de sesiones por seguridad.
        fastify.prisma.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      return reply.send({ success: true });
    },
  );
};
