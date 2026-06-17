import { z } from 'zod';

const PERIODS = ['WEEKLY', 'MONTHLY', 'YEARLY'] as const;

export const createBudgetSchema = z.object({
  categoryId: z.string().min(1),
  limitCents: z.number().int().positive(),
  period: z.enum(PERIODS).default('MONTHLY'),
  startDate: z.coerce.date().default(() => new Date()),
});
export type CreateBudgetInput = z.infer<typeof createBudgetSchema>;

export const updateBudgetSchema = z.object({
  limitCents: z.number().int().positive().optional(),
  period: z.enum(PERIODS).optional(),
});
export type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;
