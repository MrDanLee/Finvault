import { z } from 'zod';

export const createGoalSchema = z.object({
  name: z.string().min(1).max(100).trim(),
  targetCents: z.number().int().positive(),
  currentCents: z.number().int().min(0).default(0),
  targetDate: z.coerce.date().optional(),
});
export type CreateGoalInput = z.infer<typeof createGoalSchema>;

export const updateGoalSchema = z.object({
  name: z.string().min(1).max(100).trim().optional(),
  targetCents: z.number().int().positive().optional(),
  targetDate: z.coerce.date().nullable().optional(),
});
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;

export const contributeGoalSchema = z.object({
  amountCents: z.number().int().positive(),
});
