import { z } from 'zod';

const FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;
const TX_TYPES = ['INCOME', 'EXPENSE'] as const;

export const createRecurringSchema = z.object({
  accountId: z.string().min(1),
  type: z.enum(TX_TYPES),
  amountCents: z.number().int().positive(),
  description: z.string().min(1).max(200).trim(),
  categoryId: z.string().min(1).optional(),
  frequency: z.enum(FREQUENCIES),
  /** Fecha de la primera ejecución (por defecto, ahora). */
  startDate: z.coerce.date().default(() => new Date()),
});
export type CreateRecurringInput = z.infer<typeof createRecurringSchema>;
