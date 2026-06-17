import { api } from '../api';

export type Plan = 'FREE' | 'PRO' | 'ENTERPRISE';
export type SubscriptionStatus =
  | 'ACTIVE'
  | 'TRIALING'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'INCOMPLETE'
  | 'INCOMPLETE_EXPIRED'
  | 'UNPAID';

export interface Subscription {
  id: string;
  plan: Plan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export interface PaymentRecord {
  id: string;
  amountCents: number;
  currency: string;
  status: 'PENDING' | 'PROCESSING' | 'REQUIRES_ACTION' | 'SUCCEEDED' | 'FAILED' | 'CANCELED';
  description: string | null;
  clientSecret?: string | null;
  createdAt: string;
}

export async function getSubscription(): Promise<Subscription | null> {
  const { data } = await api.get<{ subscription: Subscription | null }>('/billing/subscription');
  return data.subscription;
}

export async function subscribeToPlan(plan: 'PRO' | 'ENTERPRISE'): Promise<Subscription> {
  const { data } = await api.post<{ subscription: Subscription }>('/billing/subscription', {
    plan,
  });
  return data.subscription;
}

export async function cancelSubscription(): Promise<Subscription> {
  const { data } = await api.delete<{ subscription: Subscription }>('/billing/subscription');
  return data.subscription;
}

export async function getPaymentMethods(): Promise<PaymentMethod[]> {
  const { data } = await api.get<{ paymentMethods: PaymentMethod[] }>('/billing/payment-methods');
  return data.paymentMethods;
}

export async function createSetupIntent(): Promise<{ clientSecret: string }> {
  const { data } = await api.post<{ clientSecret: string }>('/billing/setup-intent');
  return data;
}

export async function deletePaymentMethod(id: string): Promise<void> {
  await api.delete(`/billing/payment-methods/${id}`);
}

export async function getPayments(): Promise<PaymentRecord[]> {
  const { data } = await api.get<{ payments: PaymentRecord[] }>('/billing/payments');
  return data.payments;
}

export async function createPayment(input: {
  amountCents: number;
  description?: string;
}): Promise<PaymentRecord> {
  const { data } = await api.post<{ payment: PaymentRecord }>('/billing/payments', input);
  return data.payment;
}

export async function openBillingPortal(): Promise<string> {
  const { data } = await api.post<{ url: string }>('/billing/portal');
  return data.url;
}
