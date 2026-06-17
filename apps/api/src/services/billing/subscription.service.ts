import type {
  PrismaClient,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
} from '@prisma/client';
import type { Env } from '../../config/env.js';
import type { BillingGateway, GatewaySubscription } from './gateway.js';
import { BillingError, ensureCustomerForUser } from './billing.service.js';

/** Planes de pago (FREE no requiere suscripción en Stripe). */
export type PaidPlan = Exclude<SubscriptionPlan, 'FREE'>;

/** Devuelve el priceId de Stripe configurado para un plan de pago. */
export function priceIdForPlan(env: Env, plan: PaidPlan): string {
  const priceId = plan === 'PRO' ? env.STRIPE_PRICE_PRO : env.STRIPE_PRICE_ENTERPRISE;
  if (!priceId) throw new BillingError(`El plan ${plan} no tiene precio configurado`, 503);
  return priceId;
}

/** Mapeo inverso: dado un priceId de Stripe, deduce el plan. */
export function planForPriceId(env: Env, priceId: string | null): SubscriptionPlan {
  if (priceId && priceId === env.STRIPE_PRICE_PRO) return 'PRO';
  if (priceId && priceId === env.STRIPE_PRICE_ENTERPRISE) return 'ENTERPRISE';
  return 'FREE';
}

/** Traduce el estado de la suscripción de Stripe a nuestro enum. */
export function mapSubscriptionStatus(stripeStatus: string): SubscriptionStatus {
  switch (stripeStatus) {
    case 'active':
      return 'ACTIVE';
    case 'trialing':
      return 'TRIALING';
    case 'past_due':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELED';
    case 'unpaid':
      return 'UNPAID';
    case 'incomplete_expired':
      return 'INCOMPLETE_EXPIRED';
    case 'incomplete':
    default:
      return 'INCOMPLETE';
  }
}

const ACTIVE_STATES: SubscriptionStatus[] = ['ACTIVE', 'TRIALING', 'PAST_DUE'];

export interface SubscriptionDTO {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export function toSubscriptionDTO(sub: Subscription): SubscriptionDTO {
  return {
    id: sub.stripeSubscriptionId,
    plan: sub.plan,
    status: sub.status,
    currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
  };
}

/** Guarda/actualiza una suscripción a partir de la respuesta del gateway. */
export function upsertSubscription(
  prisma: PrismaClient,
  env: Env,
  userId: string,
  gw: GatewaySubscription,
): Promise<Subscription> {
  const data = {
    plan: planForPriceId(env, gw.priceId),
    status: mapSubscriptionStatus(gw.status),
    priceId: gw.priceId,
    currentPeriodEnd: gw.currentPeriodEnd ? new Date(gw.currentPeriodEnd) : null,
    cancelAtPeriodEnd: gw.cancelAtPeriodEnd,
  };
  return prisma.subscription.upsert({
    where: { stripeSubscriptionId: gw.id },
    create: { userId, stripeSubscriptionId: gw.id, ...data },
    update: data,
  });
}

/** Crea una suscripción a un plan de pago para el usuario. */
export async function createSubscription(
  prisma: PrismaClient,
  gateway: BillingGateway,
  env: Env,
  userId: string,
  plan: PaidPlan,
): Promise<Subscription> {
  const customerId = await ensureCustomerForUser(prisma, gateway, userId);
  const priceId = priceIdForPlan(env, plan);
  const gw = await gateway.createSubscription({ customerId, priceId });
  return upsertSubscription(prisma, env, userId, gw);
}

/** Suscripción de pago vigente del usuario (o null si está en plan gratuito). */
export async function getActiveSubscription(
  prisma: PrismaClient,
  userId: string,
): Promise<Subscription | null> {
  return prisma.subscription.findFirst({
    where: { userId, status: { in: ACTIVE_STATES } },
    orderBy: { createdAt: 'desc' },
  });
}

/** Cancela la suscripción (al final del periodo o de inmediato). */
export async function cancelSubscription(
  prisma: PrismaClient,
  gateway: BillingGateway,
  env: Env,
  userId: string,
  atPeriodEnd = true,
): Promise<Subscription> {
  const sub = await getActiveSubscription(prisma, userId);
  if (!sub) throw new BillingError('No tienes una suscripción activa', 404);
  const gw = await gateway.cancelSubscription(sub.stripeSubscriptionId, atPeriodEnd);
  return upsertSubscription(prisma, env, userId, gw);
}

/** Plan efectivo del usuario (FREE si no tiene suscripción de pago vigente). */
export async function currentPlan(prisma: PrismaClient, userId: string): Promise<SubscriptionPlan> {
  const sub = await getActiveSubscription(prisma, userId);
  return sub?.plan ?? 'FREE';
}
