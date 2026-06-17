import { api } from '../api';

export interface AppNotification {
  id: string;
  type: 'TRANSACTION' | 'BUDGET_ALERT' | 'GOAL_REACHED' | 'SECURITY' | 'SYSTEM';
  priority: 'LOW' | 'NORMAL' | 'HIGH';
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export async function getNotifications(cursor?: string): Promise<{
  notifications: AppNotification[];
  nextCursor: string | null;
}> {
  const { data } = await api.get<{ notifications: AppNotification[]; nextCursor: string | null }>(
    `/notifications${cursor ? `?cursor=${cursor}` : ''}`,
  );
  return data;
}

export async function getUnreadCount(): Promise<number> {
  const { data } = await api.get<{ count: number }>('/notifications/unread-count');
  return data.count;
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.patch(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post('/notifications/read-all');
}

export async function deleteNotification(id: string): Promise<void> {
  await api.delete(`/notifications/${id}`);
}
