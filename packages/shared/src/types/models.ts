import type {
  AccountType,
  TransactionType,
  CategoryType,
  BudgetPeriod,
  NotificationType,
} from './enums.js';

/**
 * DTOs compartidos: la forma de las entidades tal y como viajan por la API
 * (fechas serializadas como ISO string, importes en centavos).
 */

export type Role = 'USER' | 'ADMIN' | 'SUPER_ADMIN';

export interface User {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  role: Role;
  emailVerified: boolean;
  createdAt: string;
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  currency: string;
  /** Saldo en centavos. */
  balanceCents: number;
  archived: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  userId: string | null;
  name: string;
  icon: string | null;
  color: string | null;
  type: CategoryType;
  parentId: string | null;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TransactionType;
  /** Importe en centavos (siempre positivo; el signo lo da `type`). */
  amountCents: number;
  currency: string;
  description: string;
  notes: string | null;
  date: string;
  transferId: string | null;
  createdAt: string;
}

export interface Budget {
  id: string;
  userId: string;
  categoryId: string;
  limitCents: number;
  period: BudgetPeriod;
  startDate: string;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetCents: number;
  currentCents: number;
  targetDate: string | null;
  completed: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}
