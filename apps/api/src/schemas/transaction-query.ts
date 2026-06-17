import { z } from 'zod';

const TX_TYPES = ['INCOME', 'EXPENSE', 'TRANSFER'] as const;

/**
 * Filtros y paginación por cursor para el listado de transacciones.
 * Todos los campos son opcionales; vienen como query params.
 */
export const transactionQuerySchema = z.object({
  accountId: z.string().min(1).optional(),
  categoryId: z.string().min(1).optional(),
  type: z.enum(TX_TYPES).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  minAmount: z.coerce.number().int().optional(),
  maxAmount: z.coerce.number().int().optional(),
  search: z.string().min(1).max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;
