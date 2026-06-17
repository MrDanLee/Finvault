import type {
  PrismaClient,
  Notification,
  NotificationType,
  NotificationPriority,
} from '@prisma/client';
import { NotFoundError } from './account.service.js';

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export function toNotificationDTO(n: Notification): NotificationDTO {
  return {
    id: n.id,
    type: n.type,
    priority: n.priority,
    title: n.title,
    message: n.message,
    link: n.link,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  };
}

export interface CreateNotificationInput {
  type: NotificationType;
  priority?: NotificationPriority;
  title: string;
  message: string;
  link?: string | null;
}

/**
 * Crea una notificación en la base de datos. El envío en tiempo real (socket)
 * se añade en una capa superior para no acoplar el modelo con el transporte.
 */
export function createNotification(
  prisma: PrismaClient,
  userId: string,
  input: CreateNotificationInput,
): Promise<Notification> {
  return prisma.notification.create({
    data: {
      userId,
      type: input.type,
      priority: input.priority ?? 'NORMAL',
      title: input.title,
      message: input.message,
      link: input.link ?? null,
    },
  });
}

/**
 * Lista notificaciones del usuario con paginación por cursor (keyset, estable
 * y eficiente). Opcionalmente solo las no leídas.
 */
export async function listNotifications(
  prisma: PrismaClient,
  userId: string,
  opts: { limit: number; cursor?: string; unreadOnly?: boolean },
): Promise<{ items: Notification[]; nextCursor: string | null }> {
  const rows = await prisma.notification.findMany({
    where: { userId, ...(opts.unreadOnly ? { read: false } : {}) },
    orderBy: { createdAt: 'desc' },
    take: opts.limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > opts.limit;
  const items = hasMore ? rows.slice(0, opts.limit) : rows;
  return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
}

export function countUnread(prisma: PrismaClient, userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, read: false } });
}

/** Marca una notificación como leída (verificando que sea del usuario). */
export async function markRead(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<Notification> {
  const found = await prisma.notification.findFirst({ where: { id, userId } });
  if (!found) throw new NotFoundError('Notificación no encontrada');
  return prisma.notification.update({ where: { id }, data: { read: true } });
}

/** Marca todas las notificaciones del usuario como leídas. Devuelve cuántas. */
export async function markAllRead(prisma: PrismaClient, userId: string): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
  return result.count;
}

export async function deleteNotification(
  prisma: PrismaClient,
  userId: string,
  id: string,
): Promise<void> {
  const found = await prisma.notification.findFirst({ where: { id, userId } });
  if (!found) throw new NotFoundError('Notificación no encontrada');
  await prisma.notification.delete({ where: { id } });
}
