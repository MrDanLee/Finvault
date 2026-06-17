import { z } from 'zod';

const alertType = z.enum(['SPEND_OVER', 'BALANCE_UNDER', 'INCOME_OVER']);
const alertChannel = z.enum(['PUSH', 'EMAIL']);

export const createAlertSchema = z.object({
  type: alertType,
  thresholdCents: z.number().int().positive(),
  channels: z.array(alertChannel).min(1, 'Elige al menos un canal'),
  enabled: z.boolean().default(true),
});
export type CreateAlertInput = z.infer<typeof createAlertSchema>;

export const updateAlertSchema = z.object({
  thresholdCents: z.number().int().positive().optional(),
  channels: z.array(alertChannel).min(1).optional(),
  enabled: z.boolean().optional(),
});
export type UpdateAlertInput = z.infer<typeof updateAlertSchema>;
