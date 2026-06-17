import { z } from 'zod';

const CATEGORY_TYPES = ['INCOME', 'EXPENSE'] as const;
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color hex inválido (#RRGGBB)');

export const createCategorySchema = z.object({
  name: z.string().min(1).max(60).trim(),
  type: z.enum(CATEGORY_TYPES),
  icon: z.string().max(16).optional(),
  color: hexColor.optional(),
  parentId: z.string().min(1).optional(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = z.object({
  name: z.string().min(1).max(60).trim().optional(),
  icon: z.string().max(16).nullable().optional(),
  color: hexColor.nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
});
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
