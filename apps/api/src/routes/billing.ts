import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import type { BillingGateway } from '../services/billing/gateway.js';
import { BillingError, ensureCustomerForUser } from '../services/billing/billing.service.js';
import {
  createSetupIntent,
  syncPaymentMethods,
  setDefaultPaymentMethod,
  removePaymentMethod,
  toPaymentMethodDTO,
} from '../services/billing/payment-method.service.js';

export const billingRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.authenticate);

  /** Devuelve el gateway o responde 503 si la facturación está desactivada. */
  function billingOr503(reply: FastifyReply): BillingGateway | null {
    if (!fastify.billing) {
      void reply.serviceUnavailable('Facturación no disponible');
      return null;
    }
    return fastify.billing;
  }

  // Crea (o recupera) el Customer de Stripe del usuario y lo sincroniza en la BD.
  fastify.post('/billing/customer', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const customerId = await ensureCustomerForUser(fastify.prisma, gw, request.authUser!.id);
    return reply.send({ customerId });
  });

  // Inicia el guardado de una tarjeta (SetupIntent). El front confirma con Elements.
  fastify.post('/billing/setup-intent', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const result = await createSetupIntent(fastify.prisma, gw, request.authUser!.id);
    return reply.send(result);
  });

  // Lista los métodos de pago (sincronizando desde Stripe).
  fastify.get('/billing/payment-methods', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const methods = await syncPaymentMethods(fastify.prisma, gw, request.authUser!.id);
    return reply.send({ paymentMethods: methods.map(toPaymentMethodDTO) });
  });

  // Marca un método de pago como predeterminado.
  fastify.post('/billing/payment-methods/:id/default', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const { id } = request.params as { id: string };
    try {
      await setDefaultPaymentMethod(fastify.prisma, gw, request.authUser!.id, id);
      return reply.send({ ok: true });
    } catch (err) {
      if (err instanceof BillingError)
        return reply.code(err.statusCode).send({ message: err.message });
      throw err;
    }
  });

  // Elimina (desvincula) un método de pago.
  fastify.delete('/billing/payment-methods/:id', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const { id } = request.params as { id: string };
    try {
      await removePaymentMethod(fastify.prisma, gw, request.authUser!.id, id);
      return reply.code(204).send();
    } catch (err) {
      if (err instanceof BillingError)
        return reply.code(err.statusCode).send({ message: err.message });
      throw err;
    }
  });
};
