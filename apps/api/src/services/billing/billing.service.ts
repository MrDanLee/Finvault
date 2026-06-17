import type { PrismaClient, User } from '@prisma/client';
import type { BillingGateway } from './gateway.js';

/** Error de facturación con código HTTP sugerido. */
export class BillingError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400,
  ) {
    super(message);
    this.name = 'BillingError';
  }
}

/**
 * Devuelve el id de cliente de Stripe del usuario, creándolo si aún no existe
 * (creación perezosa). Cada usuario de la app tiene un único Customer en Stripe;
 * lo guardamos en `stripeCustomerId` para no recrearlo.
 */
export async function ensureCustomer(
  prisma: PrismaClient,
  gateway: BillingGateway,
  user: Pick<User, 'id' | 'email' | 'name' | 'stripeCustomerId'>,
): Promise<string> {
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const customer = await gateway.createCustomer({ email: user.email, name: user.name });
  await prisma.user.update({
    where: { id: user.id },
    data: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

/** Carga el usuario y garantiza que tiene Customer en Stripe. */
export async function ensureCustomerForUser(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return ensureCustomer(prisma, gateway, user);
}

/**
 * Crea una sesión del portal de facturación de Stripe: una página pre-hecha y
 * segura donde el usuario gestiona su plan, facturas y tarjetas. Delegar en
 * Stripe nos ahorra construir (y mantener) toda esa UI.
 */
export async function createBillingPortal(
  prisma: PrismaClient,
  gateway: BillingGateway,
  userId: string,
  returnUrl: string,
): Promise<{ url: string }> {
  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  return gateway.createBillingPortalSession({ customerId, returnUrl });
}
