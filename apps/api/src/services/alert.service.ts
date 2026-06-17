import type { PrismaClient, AlertRule, AlertType, AlertChannel } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import type { CreateAlertInput, UpdateAlertInput } from '../schemas/alert.js';

export interface AlertRuleDTO {
  id: string;
  type: AlertType;
  thresholdCents: number;
  channels: AlertChannel[];
  enabled: boolean;
  createdAt: string;
}

export function toAlertDTO(rule: AlertRule): AlertRuleDTO {
  return {
    id: rule.id,
    type: rule.type,
    thresholdCents: rule.thresholdCents,
    channels: rule.channels,
    enabled: rule.enabled,
    createdAt: rule.createdAt.toISOString(),
  };
}

/** Contexto de una transacción contra el que se evalúan las reglas. */
export interface AlertContext {
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  amountCents: number;
  accountBalanceCents: number;
}

/**
 * Decide si una regla se dispara para una transacción. Función pura: sin BD,
 * fácil de testear con todos los casos límite.
 */
export function ruleFires(
  rule: Pick<AlertRule, 'type' | 'thresholdCents'>,
  ctx: AlertContext,
): boolean {
  switch (rule.type) {
    case 'SPEND_OVER':
      return ctx.type === 'EXPENSE' && ctx.amountCents > rule.thresholdCents;
    case 'INCOME_OVER':
      return ctx.type === 'INCOME' && ctx.amountCents > rule.thresholdCents;
    case 'BALANCE_UNDER':
      return ctx.accountBalanceCents < rule.thresholdCents;
    default:
      return false;
  }
}

/** Texto legible de la alerta disparada (para la notificación). */
export function alertMessage(rule: Pick<AlertRule, 'type' | 'thresholdCents'>): string {
  const amount = (rule.thresholdCents / 100).toFixed(2);
  switch (rule.type) {
    case 'SPEND_OVER':
      return `Has realizado un gasto superior a ${amount}.`;
    case 'INCOME_OVER':
      return `Has recibido un ingreso superior a ${amount}.`;
    case 'BALANCE_UNDER':
      return `El saldo de una cuenta ha bajado de ${amount}.`;
    default:
      return 'Se ha activado una alerta.';
  }
}

// ---- CRUD ----
export function listAlertRules(prisma: PrismaClient, userId: string): Promise<AlertRule[]> {
  return prisma.alertRule.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

export function createAlertRule(
  prisma: PrismaClient,
  userId: string,
  input: CreateAlertInput,
): Promise<AlertRule> {
  return prisma.alertRule.create({
    data: {
      userId,
      type: input.type,
      thresholdCents: input.thresholdCents,
      channels: input.channels,
      enabled: input.enabled ?? true,
    },
  });
}

async function getOwnRule(prisma: PrismaClient, userId: string, id: string): Promise<AlertRule> {
  const rule = await prisma.alertRule.findFirst({ where: { id, userId } });
  if (!rule) throw new NotFoundError('Alerta no encontrada');
  return rule;
}

export async function updateAlertRule(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateAlertInput,
): Promise<AlertRule> {
  await getOwnRule(prisma, userId, id);
  return prisma.alertRule.update({
    where: { id },
    data: {
      ...(input.thresholdCents !== undefined ? { thresholdCents: input.thresholdCents } : {}),
      ...(input.channels !== undefined ? { channels: input.channels } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
    },
  });
}

export async function deleteAlertRule(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  await getOwnRule(prisma, userId, id);
  await prisma.alertRule.delete({ where: { id } });
}
