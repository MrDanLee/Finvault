import type { PrismaClient, PaymentMethod } from '@prisma/client';
import type { BillingGateway } from './gateway.js';
import { BillingError, ensureCustomerForUser } from './billing.service.js';

export interface PaymentMethodDTO {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export function toPaymentMethodDTO(pm: PaymentMethod): PaymentMethodDTO {
  return {
    id: pm.stripePaymentMethodId,
    brand: pm.brand,
    last4: pm.last4,
    expMonth: pm.expMonth,
    expYear: pm.expYear,
    isDefault: pm.isDefault,
  };
}

/**
 * Crea un SetupIntent: un "permiso" para guardar una tarjeta sin cobrarla. El
 * frontend usa su `clientSecret` con Stripe Elements para tokenizar la tarjeta.
 * El número de tarjeta NUNCA llega a nuestro servidor.
 */
export async function createSetupIntent(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
): Promise<{ clientSecret: string }> {
  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  const intent = await gateway.createSetupIntent(customerId);
  return { clientSecret: intent.clientSecret };
}

/**
 * Sincroniza los métodos de pago del usuario desde Stripe a nuestra BD.
 * Stripe es la fuente de verdad; reflejamos su estado localmente para poder
 * mostrarlos sin llamar a Stripe en cada carga.
 */
export async function syncPaymentMethods(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
): Promise<PaymentMethod[]> {
  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  const remote = await gateway.listPaymentMethods(customerId);
  const remoteIds = remote.map((pm) => pm.id);

  await prisma.$transaction([
    // Elimina localmente los que ya no existen en Stripe.
    prisma.paymentMethod.deleteMany({
      where: {
        userId,
        stripePaymentMethodId: { notIn: remoteIds.length ? remoteIds : ['__none__'] },
      },
    }),
    // Inserta/actualiza los actuales.
    ...remote.map((pm) =>
      prisma.paymentMethod.upsert({
        where: { stripePaymentMethodId: pm.id },
        create: {
          userId,
          stripePaymentMethodId: pm.id,
          brand: pm.brand,
          last4: pm.last4,
          expMonth: pm.expMonth,
          expYear: pm.expYear,
        },
        update: { brand: pm.brand, last4: pm.last4, expMonth: pm.expMonth, expYear: pm.expYear },
      }),
    ),
  ]);

  return prisma.paymentMethod.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}

export function listPaymentMethods(prisma: PrismaClient, userId: string): Promise<PaymentMethod[]> {
  return prisma.paymentMethod.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
}

/** Marca un método de pago como predeterminado (en Stripe y localmente). */
export async function setDefaultPaymentMethod(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
  stripePaymentMethodId: string,
): Promise<void> {
  const pm = await prisma.paymentMethod.findFirst({
    where: { userId, stripePaymentMethodId },
  });
  if (!pm) throw new BillingError('Método de pago no encontrado', 404);

  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  await gateway.setDefaultPaymentMethod(customerId, stripePaymentMethodId);

  await prisma.$transaction([
    prisma.paymentMethod.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.paymentMethod.update({ where: { id: pm.id }, data: { isDefault: true } }),
  ]);
}

/** Desvincula un método de pago en Stripe y lo elimina localmente. */
export async function removePaymentMethod(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
  stripePaymentMethodId: string,
): Promise<void> {
  const pm = await prisma.paymentMethod.findFirst({
    where: { userId, stripePaymentMethodId },
  });
  if (!pm) throw new BillingError('Método de pago no encontrado', 404);

  await gateway.detachPaymentMethod(stripePaymentMethodId);
  await prisma.paymentMethod.delete({ where: { id: pm.id } });
}
