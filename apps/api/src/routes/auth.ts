import type { FastifyPluginAsync } from 'fastify';
import { registerSchema } from '../schemas/auth.js';
import { registerUser, toPublicUser, EmailAlreadyInUseError } from '../services/auth.service.js';

/**
 * Rutas de autenticación.
 *  - POST /auth/register → crea un usuario con contraseña hasheada.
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
};
