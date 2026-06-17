import { randomUUID } from 'node:crypto';
import type { PrismaClient, Transaction } from '@prisma/client';
import { NotFoundError } from './account.service.js';
import type { CreateTransferInput } from '../schemas/transfer.js';

export class TransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransferError';
  }
}

/**
 * Transfiere dinero entre dos cuentas del usuario.
 *
 * Crea DOS transacciones (débito en origen, crédito en destino) que comparten
 * un `transferId`, y ajusta ambos saldos. Todo ocurre dentro de UNA transacción
 * de base de datos: es TODO o NADA (atomicidad ACID). Si algo falla, ningún
 * saldo cambia.
 */
export async function createTransfer(
  prisma: PrismaClient,
  userId: string,
  input: CreateTransferInput,
): Promise<{ transferId: string; debit: Transaction; credit: Transaction }> {
  return prisma.$transaction(async (tx) => {
    const [from, to] = await Promise.all([
      tx.account.findFirst({ where: { id: input.fromAccountId, userId } }),
      tx.account.findFirst({ where: { id: input.toAccountId, userId } }),
    ]);
    if (!from || !to) {
      throw new NotFoundError('Cuenta de origen o destino no encontrada');
    }
    if (from.currency !== to.currency) {
      throw new TransferError('Las cuentas deben usar la misma moneda');
    }

    const transferId = randomUUID();
    const description = input.description ?? `Transferencia ${from.name} → ${to.name}`;

    const debit = await tx.transaction.create({
      data: {
        userId,
        accountId: from.id,
        type: 'TRANSFER',
        amountCents: input.amountCents,
        currency: from.currency,
        description,
        date: input.date,
        transferId,
      },
    });

    const credit = await tx.transaction.create({
      data: {
        userId,
        accountId: to.id,
        type: 'TRANSFER',
        amountCents: input.amountCents,
        currency: to.currency,
        description,
        date: input.date,
        transferId,
      },
    });

    await tx.account.update({
      where: { id: from.id },
      data: { balanceCents: { decrement: input.amountCents } },
    });
    await tx.account.update({
      where: { id: to.id },
      data: { balanceCents: { increment: input.amountCents } },
    });

    return { transferId, debit, credit };
  });
}
