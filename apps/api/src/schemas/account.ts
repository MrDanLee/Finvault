import { z } from 'zod';

const ACCOUNT_TYPES = ['CHECKING', 'SAVINGS', 'INVESTMENT', 'CREDIT_CARD', 'CASH'] as const;

export const createAccountSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  type: z.enum(ACCOUNT_TYPES),
  currency: z.string().length(3).toUpperCase().default('USD'),
  /** Saldo inicial en centavos (entero). */
  balanceCents: z.number().int().default(0),
});
export type CreateAccountInput = z.infer<typeof createAccountSchema>;

export const updateAccountSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  type: z.enum(ACCOUNT_TYPES).optional(),
  archived: z.boolean().optional(),
});
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
