import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import type { BillingGateway } from '../services/billing/gateway.js';
import {
  BillingError,
  ensureCustomerForUser,
  createBillingPortal,
} from '../services/billing/billing.service.js';
import {
  createSetupIntent,
  syncPaymentMethods,
  setDefaultPaymentMethod,
  removePaymentMethod,
  toPaymentMethodDTO,
} from '../services/billing/payment-method.service.js';
import { createPayment, listPayments, toPaymentDTO } from '../services/billing/payment.service.js';
import {
  createSubscription,
  getActiveSubscription,
  cancelSubscription,
  toSubscriptionDTO,
} from '../services/billing/subscription.service.js';
import { userFeatures } from '../services/billing/features.service.js';
import { currentPlan } from '../services/billing/subscription.service.js';
import { createPaymentSchema, createSubscriptionSchema } from '../schemas/payment.js';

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

  // Crea un pago puntual (PaymentIntent).
  fastify.post('/billing/payments', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const parsed = createPaymentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.badRequest(parsed.error.issues.map((i) => i.message).join(', '));
    }
    const idempotencyKey = request.headers['idempotency-key'];
    const { payment, clientSecret } = await createPayment(
      fastify.prisma,
      gw,
      request.authUser!.id,
      {
        ...parsed.data,
        ...(typeof idempotencyKey === 'string' ? { idempotencyKey } : {}),
      },
    );
    return reply.code(201).send({ payment: toPaymentDTO(payment, clientSecret) });
  });

  // Historial de pagos del usuario.
  fastify.get('/billing/payments', async (request, reply) => {
    const payments = await listPayments(fastify.prisma, request.authUser!.id);
    return reply.send({ payments: payments.map((p) => toPaymentDTO(p)) });
  });

  // Crea una suscripción a un plan de pago.
  fastify.post('/billing/subscription', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const parsed = createSubscriptionSchema.safeParse(request.body);
    if (!parsed.success) return reply.badRequest('Plan inválido');
    try {
      const sub = await createSubscription(
        fastify.prisma,
        gw,
        fastify.env,
        request.authUser!.id,
        parsed.data.plan,
      );
      return reply.code(201).send({ subscription: toSubscriptionDTO(sub) });
    } catch (err) {
      if (err instanceof BillingError)
        return reply.code(err.statusCode).send({ message: err.message });
      throw err;
    }
  });

  // Crea una sesión del portal de facturación de Stripe y devuelve su URL.
  fastify.post('/billing/portal', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    const { url } = await createBillingPortal(
      fastify.prisma,
      gw,
      request.authUser!.id,
      `${fastify.env.WEB_URL}/billing`,
    );
    return reply.send({ url });
  });

  // Suscripción vigente (o plan gratuito si no hay).
  fastify.get('/billing/subscription', async (request, reply) => {
    const sub = await getActiveSubscription(fastify.prisma, request.authUser!.id);
    return reply.send({ subscription: sub ? toSubscriptionDTO(sub) : null });
  });

  // Plan efectivo y features desbloqueadas (las usa el frontend para mostrar/ocultar).
  fastify.get('/billing/features', async (request, reply) => {
    const [plan, features] = await Promise.all([
      currentPlan(fastify.prisma, request.authUser!.id),
      userFeatures(fastify.prisma, request.authUser!.id),
    ]);
    return reply.send({ plan, features });
  });

  // Cancela la suscripción al final del periodo.
  fastify.delete('/billing/subscription', async (request, reply) => {
    const gw = billingOr503(reply);
    if (!gw) return reply;
    try {
      const sub = await cancelSubscription(fastify.prisma, gw, fastify.env, request.authUser!.id);
      return reply.send({ subscription: toSubscriptionDTO(sub) });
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
