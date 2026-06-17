import type { Account, Transaction } from '@finvault/shared';
import { api } from '../api';

// ---- Tipos de respuesta de la API ----
export interface PeriodSummary {
  incomeCents: number;
  expenseCents: number;
  netCents: number;
}
export interface DashboardSummary {
  totalBalanceCents: number;
  thisMonth: PeriodSummary;
  lastMonth: PeriodSummary;
  expenseChangePercent: number;
  dailyAvgExpenseCents: number;
}
export interface CategorySlice {
  categoryId: string | null;
  categoryName: string;
  totalCents: number;
}
export interface MonthlyPoint {
  month: string;
  incomeCents: number;
  expenseCents: number;
}
export interface BudgetStatus {
  id: string;
  categoryId: string;
  limitCents: number;
  period: 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  spentCents: number;
  remainingCents: number;
  percent: number;
}
export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  currentCents: number;
  targetDate: string | null;
  completed: boolean;
  percent: number;
  suggestedMonthlyCents: number;
}
export interface Category {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  type: 'INCOME' | 'EXPENSE';
  isDefault: boolean;
}

// ---- Funciones ----
export async function getAccounts(): Promise<Account[]> {
  const { data } = await api.get<{ accounts: Account[] }>('/accounts');
  return data.accounts;
}
export async function createAccount(input: {
  name: string;
  type: string;
  balanceCents: number;
}): Promise<Account> {
  const { data } = await api.post<{ account: Account }>('/accounts', input);
  return data.account;
}

export async function getTransactions(query = ''): Promise<{
  transactions: Transaction[];
  nextCursor: string | null;
}> {
  const { data } = await api.get<{ transactions: Transaction[]; nextCursor: string | null }>(
    `/transactions${query}`,
  );
  return data;
}
export async function createTransaction(input: {
  accountId: string;
  type: 'INCOME' | 'EXPENSE';
  amountCents: number;
  description: string;
  categoryId?: string;
  date?: string;
}): Promise<Transaction> {
  const { data } = await api.post<{ transaction: Transaction }>('/transactions', input);
  return data.transaction;
}

export async function getCategories(): Promise<Category[]> {
  const { data } = await api.get<{ categories: Category[] }>('/categories');
  return data.categories;
}

export async function getSummary(): Promise<DashboardSummary> {
  const { data } = await api.get<DashboardSummary>('/stats/summary');
  return data;
}
export async function getMonthly(months = 6): Promise<MonthlyPoint[]> {
  const { data } = await api.get<{ points: MonthlyPoint[] }>(`/stats/monthly?months=${months}`);
  return data.points;
}
export async function getByCategory(
  type: 'INCOME' | 'EXPENSE' = 'EXPENSE',
): Promise<CategorySlice[]> {
  const { data } = await api.get<{ slices: CategorySlice[] }>(`/stats/by-category?type=${type}`);
  return data.slices;
}

export async function getBudgets(): Promise<BudgetStatus[]> {
  const { data } = await api.get<{ budgets: BudgetStatus[] }>('/budgets');
  return data.budgets;
}
export async function createBudget(input: {
  categoryId: string;
  limitCents: number;
  period: 'WEEKLY' | 'MONTHLY' | 'YEARLY';
}): Promise<BudgetStatus> {
  const { data } = await api.post<{ budget: BudgetStatus }>('/budgets', input);
  return data.budget;
}

export async function getGoals(): Promise<Goal[]> {
  const { data } = await api.get<{ goals: Goal[] }>('/goals');
  return data.goals;
}
export async function createGoal(input: {
  name: string;
  targetCents: number;
  targetDate?: string;
}): Promise<Goal> {
  const { data } = await api.post<{ goal: Goal }>('/goals', input);
  return data.goal;
}
export async function contributeGoal(id: string, amountCents: number): Promise<Goal> {
  const { data } = await api.post<{ goal: Goal }>(`/goals/${id}/contribute`, { amountCents });
  return data.goal;
}
