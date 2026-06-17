import { api } from '../api';

export type AlertType = 'SPEND_OVER' | 'BALANCE_UNDER' | 'INCOME_OVER';
export type AlertChannel = 'PUSH' | 'EMAIL';

export interface AlertRule {
  id: string;
  type: AlertType;
  thresholdCents: number;
  channels: AlertChannel[];
  enabled: boolean;
  createdAt: string;
}

export async function getAlerts(): Promise<AlertRule[]> {
  const { data } = await api.get<{ alerts: AlertRule[] }>('/alerts');
  return data.alerts;
}

export async function createAlert(input: {
  type: AlertType;
  thresholdCents: number;
  channels: AlertChannel[];
}): Promise<AlertRule> {
  const { data } = await api.post<{ alert: AlertRule }>('/alerts', input);
  return data.alert;
}

export async function updateAlert(
  id: string,
  input: { enabled?: boolean; thresholdCents?: number; channels?: AlertChannel[] },
): Promise<AlertRule> {
  const { data } = await api.patch<{ alert: AlertRule }>(`/alerts/${id}`, input);
  return data.alert;
}

export async function deleteAlert(id: string): Promise<void> {
  await api.delete(`/alerts/${id}`);
}
