import type { PrismaClient, Payment, PaymentStatus } from '@prisma/client';
import type { BillingGateway } from './gateway.js';
import { ensureCustomerForUser } from './billing.service.js';

/** Traduce el estado de un PaymentIntent de Stripe a nuestro enum. */
export function mapPaymentStatus(stripeStatus: string): PaymentStatus {
  switch (stripeStatus) {
    case 'succeeded':
      return 'SUCCEEDED';
    case 'processing':
      return 'PROCESSING';
    case 'requires_action':
    case 'requires_confirmation':
      return 'REQUIRES_ACTION';
    case 'canceled':
      return 'CANCELED';
    case 'requires_payment_method':
      return 'PENDING';
    default:
      return 'PENDING';
  }
}

export interface PaymentDTO {
  id: string;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  description: string | null;
  clientSecret?: string | null;
  createdAt: string;
}

export function toPaymentDTO(payment: Payment, clientSecret?: string | null): PaymentDTO {
  return {
    id: payment.stripePaymentIntentId,
    amountCents: payment.amountCents,
    currency: payment.currency,
    status: payment.status,
    description: payment.description,
    ...(clientSecret !== undefined ? { clientSecret } : {}),
    createdAt: payment.createdAt.toISOString(),
  };
}

export interface CreatePaymentInput {
  amountCents: number;
  currency?: string | undefined;
  description?: string | undefined;
  paymentMethodId?: string | undefined;
}

/**
 * Crea un pago puntual: abre un PaymentIntent en Stripe y lo registra en nuestra
 * BD con su estado. Si se pasa un método de pago, intenta cobrar al momento; si
 * no, devuelve un `clientSecret` para que el frontend lo confirme con Elements.
 */
export async function createPayment(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
  input: CreatePaymentInput,
): Promise<{ payment: Payment; clientSecret: string | null }> {
  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  const currency = input.currency ?? 'usd';

  const intent = await gateway.createPaymentIntent({
    customerId,
    amountCents: input.amountCents,
    currency,
    ...(input.description ? { description: input.description } : {}),
    ...(input.paymentMethodId ? { paymentMethodId: input.paymentMethodId } : {}),
  });

  const payment = await prisma.payment.create({
    data: {
      userId,
      stripePaymentIntentId: intent.id,
      amountCents: intent.amountCents,
      currency: intent.currency,
      status: mapPaymentStatus(intent.status),
      description: input.description ?? null,
    },
  });

  return { payment, clientSecret: intent.clientSecret };
}

export function listPayments(prisma: PrismaClient, userId: string): Promise<Payment[]> {
  return prisma.payment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}

/**
 * Actualiza el estado de un pago por su id de Stripe (lo usan los webhooks).
 * Es idempotente: si el pago no existe, no hace nada.
 */
export async function updatePaymentStatusByIntent(
  prisma: PrismaClient,
  stripePaymentIntentId: string,
  status: PaymentStatus,
): Promise<void> {
  await prisma.payment.updateMany({
    where: { stripePaymentIntentId },
    data: { status },
  });
}
