import type { Server as SocketServer } from 'socket.io';

/** Eventos que el servidor envía al cliente por WebSocket y su payload. */
export interface ServerToClientEvents {
  'notification:new': {
    id: string;
    type: string;
    priority: string;
    title: string;
    message: string;
    link: string | null;
    read: boolean;
    createdAt: string;
  };
  'notification:unread-count': { count: number };
  /** Señal genérica para que el cliente refresque datos derivados. */
  'data:invalidate': { resource: 'transactions' | 'accounts' | 'budgets' | 'goals' };
}

/** Nombre de la sala privada de un usuario (cada cliente entra en la suya). */
export function userRoom(userId: string): string {
  return `user:${userId}`;
}

/** Emite un evento tipado a todos los sockets de un usuario. */
export function emitToUser<E extends keyof ServerToClientEvents>(
  io: SocketServer | undefined,
  userId: string,
  event: E,
  payload: ServerToClientEvents[E],
): void {
  io?.to(userRoom(userId)).emit(event, payload);
}
