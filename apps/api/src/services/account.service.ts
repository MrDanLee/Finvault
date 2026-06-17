import type { Account, PrismaClient } from '@prisma/client';
import type { Account as AccountDTO } from '@finvault/shared';
import type { CreateAccountInput, UpdateAccountInput } from '../schemas/account.js';

/** Error de recurso no encontrado o no perteneciente al usuario. */
export class NotFoundError extends Error {
  constructor(message = 'Recurso no encontrado') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export function toAccountDTO(account: Account): AccountDTO {
  return {
    id: account.id,
    userId: account.userId,
    name: account.name,
    type: account.type,
    currency: account.currency,
    balanceCents: account.balanceCents,
    archived: account.archived,
    createdAt: account.createdAt.toISOString(),
  };
}

export function listAccounts(prisma: PrismaClient, userId: string): Promise<Account[]> {
  return prisma.account.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function getAccount(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<Account> {
  const account = await prisma.account.findFirst({ where: { id, userId } });
  if (!account) {
    throw new NotFoundError('Cuenta no encontrada');
  }
  return account;
}

export function createAccount(
  prisma: PrismaClient,
  userId: string,
  input: CreateAccountInput,
): Promise<Account> {
  return prisma.account.create({
    data: {
      userId,
      name: input.name,
      type: input.type,
      currency: input.currency,
      balanceCents: input.balanceCents,
    },
  });
}

export async function updateAccount(
  prisma: PrismaClient,
  userId: string,
  id: string,
  input: UpdateAccountInput,
): Promise<Account> {
  await getAccount(prisma, userId, id); // valida pertenencia
  return prisma.account.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.archived !== undefined ? { archived: input.archived } : {}),
    },
  });
}

export async function deleteAccount(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  await getAccount(prisma, userId, id);
  await prisma.account.delete({ where: { id } });
}
