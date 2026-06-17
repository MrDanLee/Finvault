import type { PrismaClient, SavingsGoal } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import type { CreateGoalInput, UpdateGoalInput } from '../schemas/goal.js';

/**
 * Aporte mensual sugerido para alcanzar la meta antes de su fecha objetivo.
 * Función pura: divide lo que falta entre los meses restantes (mínimo 1).
 */
export function suggestedMonthlyCents(
  goal: Pick<SavingsGoal, 'targetCents' | 'currentCents' | 'targetDate'>,
  now = new Date(),
): number {
  const remaining = goal.targetCents - goal.currentCents;
  if (remaining <= 0 || !goal.targetDate) return 0;
  const monthsLeft =
    (goal.targetDate.getFullYear() - now.getFullYear()) * 12 +
    (goal.targetDate.getMonth() - now.getMonth());
  return Math.ceil(remaining / Math.max(monthsLeft, 1));
}

export interface GoalDTO {
  id: string;
  name: string;
  targetCents: number;
  currentCents: number;
  targetDate: string | null;
  completed: boolean;
  percent: number;
  suggestedMonthlyCents: number;
}

export function toGoalDTO(goal: SavingsGoal, now = new Date()): GoalDTO {
  return {
    id: goal.id,
    name: goal.name,
    targetCents: goal.targetCents,
    currentCents: goal.currentCents,
    targetDate: goal.targetDate?.toISOString() ?? null,
    completed: goal.completed,
    percent: goal.targetCents > 0 ? Math.round((goal.currentCents / goal.targetCents) * 100) : 0,
    suggestedMonthlyCents: suggestedMonthlyCents(goal, now),
  };
}

export function listGoals(prisma: PrismaClient, userId: string): Promise<SavingsGoal[]> {
  return prisma.savingsGoal.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

export function createGoal(
  prisma: PrismaClient,
  userId: string,
  input: CreateGoalInput,
): Promise<SavingsGoal> {
  return prisma.savingsGoal.create({
    data: {
      userId,
      name: input.name,
      targetCents: input.targetCents,
      currentCents: input.currentCents,
      targetDate: input.targetDate ?? null,
      completed: input.currentCents >= input.targetCents,
    },
  });
}

async function getOwnGoal(prisma: PrismaClient, userId: string, id: string): Promise<SavingsGoal> {
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId } });
  if (!goal) throw new NotFoundError('Meta no encontrada');
  return goal;
}

export async function updateGoal(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateGoalInput,
): Promise<SavingsGoal> {
  await getOwnGoal(prisma, userId, id);
  return prisma.savingsGoal.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.targetCents !== undefined ? { targetCents: input.targetCents } : {}),
      ...(input.targetDate !== undefined ? { targetDate: input.targetDate } : {}),
    },
  });
}

/** Aporta dinero a una meta y la marca como completada si alcanza el objetivo. */
export async function contributeToGoal(
  prisma: PrismaClient,
  userId: string,
  id: string,
  amountCents: number,
): Promise<SavingsGoal> {
  const goal = await getOwnGoal(prisma, userId, id);
  const current = goal.currentCents + amountCents;
  return prisma.savingsGoal.update({
    where: { id },
    data: { currentCents: current, completed: current >= goal.targetCents },
  });
}

export async function deleteGoal(prisma: PrismaClient, userId: string, id: string): Promise<void> {
  await getOwnGoal(prisma, userId, id);
  await prisma.savingsGoal.delete({ where: { id } });
}
