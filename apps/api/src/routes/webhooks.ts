import type { FastifyPluginAsync } from 'fastify';
import { handleWebhookEvent } from '../services/billing/webhook.service.js';

/**
 * Webhook de Stripe. Stripe nos AVISA cuando algo pasa (pago, suscripción…).
 *
 * - Sin autenticación de usuario: la seguridad es la FIRMA del webhook, que
 *   verificamos con el secreto compartido. Sin firma válida → 400.
 * - Necesita el cuerpo CRUDO (sin parsear) para verificar la firma, por eso
 *   sobreescribimos el parser de JSON solo en este plugin.
 */
export const webhookRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/webhooks/stripe', async (request, reply) => {
    if (!fastify.billing) return reply.serviceUnavailable('Facturación no disponible');

    const signature = request.headers['stripe-signature'];
    if (typeof signature !== 'string') {
      return reply.badRequest('Falta la firma de Stripe');
    }

    // El cuerpo crudo lo captura el parser global (app.ts) en `request.rawBody`.
    const rawBody = request.rawBody ?? Buffer.from('');

    let event;
    try {
      event = fastify.billing.constructWebhookEvent(rawBody, signature);
    } catch (err) {
      fastify.log.warn({ err }, 'Webhook de Stripe con firma inválida');
      return reply.badRequest('Firma inválida');
    }

    const processed = await handleWebhookEvent(fastify.prisma, fastify.env, event);
    return reply.send({ received: true, processed });
  });
};
