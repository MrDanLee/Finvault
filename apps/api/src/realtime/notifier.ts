import type { FastifyInstance } from 'fastify';
import type { Notification } from '@prisma/client';
import {
  createNotification,
  countUnread,
  toNotificationDTO,
  type CreateNotificationInput,
} from '../services/notification.service.js';
import { emitToUser } from './emit.js';

/** Lo que el notificador necesita de la app: la BD y el servidor de sockets. */
export type Notifier = Pick<FastifyInstance, 'prisma' | 'io'>;

/**
 * Crea una notificación y la entrega en tiempo real por WebSocket:
 *  1. La persiste en la base de datos (se verá aunque el usuario esté offline).
 *  2. Emite `notification:new` a la sala del usuario (todas sus pestañas).
 *  3. Emite el nuevo contador de no leídas para actualizar el badge.
 *
 * Si el usuario no está conectado, los pasos 2 y 3 simplemente no llegan a
 * nadie: la verá la próxima vez que abra la app (patrón fallback).
 */
export async function notify(
  app: Notifier,
  userId: string,
  input: CreateNotificationInput,
): Promise<Notification> {
  const notification = await createNotification(app.prisma, userId, input);

  emitToUser(app.io, userId, 'notification:new', toNotificationDTO(notification));

  const count = await countUnread(app.prisma, userId);
  emitToUser(app.io, userId, 'notification:unread-count', { count });

  return notification;
}
