import { z } from 'zod';

export const createPaymentSchema = z.object({
  amountCents: z.number().int().positive(),
  currency: z.string().length(3).toLowerCase().optional(),
  description: z.string().max(200).optional(),
  paymentMethodId: z.string().optional(),
});
export type CreatePaymentBody = z.infer<typeof createPaymentSchema>;

export const createSubscriptionSchema = z.object({
  plan: z.enum(['PRO', 'ENTERPRISE']),
});
export type CreateSubscriptionBody = z.infer<typeof createSubscriptionSchema>;
