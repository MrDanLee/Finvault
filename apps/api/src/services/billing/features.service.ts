import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { PrismaClient, SubscriptionPlan } from '@prisma/client';
import { currentPlan } from './subscription.service.js';

/**
 * Qué desbloquea cada plan. Las flags booleanas se usan con `requireFeature`
 * para proteger rutas; `maxAccounts` es un límite numérico.
 */
export interface PlanFeatures {
  maxAccounts: number;
  advancedAnalytics: boolean;
  customAlerts: boolean;
  csvExport: boolean;
  prioritySupport: boolean;
  multiUser: boolean;
}

/** Flags booleanas que pueden exigirse en una ruta. */
export type BooleanFeature = {
  [K in keyof PlanFeatures]: PlanFeatures[K] extends boolean ? K : never;
}[keyof PlanFeatures];

const FEATURES: Record<SubscriptionPlan, PlanFeatures> = {
  FREE: {
    maxAccounts: 3,
    advancedAnalytics: false,
    customAlerts: true,
    csvExport: true,
    prioritySupport: false,
    multiUser: false,
  },
  PRO: {
    maxAccounts: Number.MAX_SAFE_INTEGER,
    advancedAnalytics: true,
    customAlerts: true,
    csvExport: true,
    prioritySupport: true,
    multiUser: false,
  },
  ENTERPRISE: {
    maxAccounts: Number.MAX_SAFE_INTEGER,
    advancedAnalytics: true,
    customAlerts: true,
    csvExport: true,
    prioritySupport: true,
    multiUser: true,
  },
};

export function planFeatures(plan: SubscriptionPlan): PlanFeatures {
  return FEATURES[plan];
}

/** Features efectivas del usuario según su plan vigente. */
export async function userFeatures(prisma: PrismaClient, userId: string): Promise<PlanFeatures> {
  const plan = await currentPlan(prisma, userId);
  return planFeatures(plan);
}

/** ¿Tiene el plan acceso a una feature booleana? */
export function planHasFeature(plan: SubscriptionPlan, feature: BooleanFeature): boolean {
  return FEATURES[plan][feature];
}

/**
 * preHandler que exige una feature del plan. Debe ir DESPUÉS de `authenticate`.
 * Si el plan del usuario no la incluye, responde 403 con un aviso para subir de
 * plan (gating de acceso por suscripción).
 */
export function requireFeature(
  fastify: FastifyInstance,
  feature: BooleanFeature,
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  return async (request, reply) => {
    const plan = await currentPlan(fastify.prisma, request.authUser!.id);
    if (!planHasFeature(plan, feature)) {
      reply.forbidden('Esta función requiere un plan superior');
    }
  };
}
