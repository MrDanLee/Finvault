import { z } from 'zod';

const TX_TYPES = ['INCOME', 'EXPENSE'] as const;

export const createTransactionSchema = z.object({
  accountId: z.string().min(1),
  type: z.enum(TX_TYPES),
  /** Importe SIEMPRE positivo, en centavos. El signo lo determina `type`. */
  amountCents: z.number().int().positive(),
  categoryId: z.string().min(1).optional(),
  description: z.string().min(1).max(200).trim(),
  notes: z.string().max(1000).trim().optional(),
  date: z.coerce.date().default(() => new Date()),
});
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = z.object({
  amountCents: z.number().int().positive().optional(),
  type: z.enum(TX_TYPES).optional(),
  categoryId: z.string().min(1).nullable().optional(),
  description: z.string().min(1).max(200).trim().optional(),
  notes: z.string().max(1000).trim().nullable().optional(),
  date: z.coerce.date().optional(),
});
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
