import { z } from 'zod';

export const createTransferSchema = z
  .object({
    fromAccountId: z.string().min(1),
    toAccountId: z.string().min(1),
    amountCents: z.number().int().positive(),
    description: z.string().max(200).trim().optional(),
    date: z.coerce.date().default(() => new Date()),
  })
  .refine((d) => d.fromAccountId !== d.toAccountId, {
    message: 'La cuenta de origen y destino deben ser distintas',
    path: ['toAccountId'],
  });
export type CreateTransferInput = z.infer<typeof createTransferSchema>;
