import { z } from 'zod';

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color hex inválido');

export const createTagSchema = z.object({
  name: z.string().min(1).max(40).trim(),
  color: hexColor.optional(),
});
export type CreateTagInput = z.infer<typeof createTagSchema>;

export const setTransactionTagsSchema = z.object({
  tagIds: z.array(z.string().min(1)).max(20),
});
export type SetTransactionTagsInput = z.infer<typeof setTransactionTagsSchema>;
