import type { FastifyPluginAsync } from 'fastify';
import { ensureCustomerForUser } from '../services/billing/billing.service.js';

export const billingRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  // Crea (o recupera) el Customer de Stripe del usuario y lo sincroniza en la BD.
  fastify.post('/billing/customer', async (request, reply) => {
    if (!fastify.billing) return reply.serviceUnavailable('Facturación no disponible');
    const customerId = await ensureCustomerForUser(
      fastify.prisma,
      fastify.billing,
      request.authUser!.id,
    );
    return reply.send({ customerId });
  });
};
