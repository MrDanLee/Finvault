'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from './auth-context';
import { getAccessToken } from './api';
import { getUnreadCount, type AppNotification } from './api/notifications';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/** Recursos que pueden invalidarse para forzar un refetch en la UI. */
export type InvalidateResource = 'transactions' | 'accounts' | 'budgets' | 'goals';

interface RealtimeEvents {
  'notification:new': AppNotification;
  'notification:unread-count': { count: number };
  'data:invalidate': { resource: InvalidateResource };
}

interface RealtimeValue {
  /** Número de notificaciones sin leer (se mantiene en tiempo real). */
  unread: number;
  setUnread: (next: number | ((c: number) => number)) => void;
  /** Suscribe un handler a un evento del servidor. Devuelve la función de baja. */
  on: <E extends keyof RealtimeEvents>(
    event: E,
    handler: (payload: RealtimeEvents[E]) => void,
  ) => () => void;
}

const RealtimeContext = createContext<RealtimeValue | null>(null);

/**
 * Proveedor de tiempo real: abre el WebSocket autenticado y reparte los eventos
 * del servidor a quien se suscriba. Centraliza el contador de no leídas para que
 * la campana y los toasts compartan el mismo estado.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  // Registro de handlers por evento (no provoca re-render al cambiar).
  const handlers = useRef<Map<string, Set<(payload: unknown) => void>>>(new Map());

  const on = useCallback<RealtimeValue['on']>((event, handler) => {
    const set = handlers.current.get(event) ?? new Set();
    set.add(handler as (payload: unknown) => void);
    handlers.current.set(event, set);
    return () => set.delete(handler as (payload: unknown) => void);
  }, []);

  const emit = useCallback((event: string, payload: unknown) => {
    handlers.current.get(event)?.forEach((h) => h(payload));
  }, []);

  // Contador inicial al autenticarse.
  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    void getUnreadCount()
      .then(setUnread)
      .catch(() => undefined);
  }, [user]);

  // Conexión del socket mientras haya sesión.
  useEffect(() => {
    const token = getAccessToken();
    if (!user || !token) return;

    const socket: Socket = io(SOCKET_URL, {
      transports: ['websocket'],
      auth: { token },
    });

    socket.on('notification:new', (n: AppNotification) => emit('notification:new', n));
    socket.on('notification:unread-count', (p: { count: number }) => {
      setUnread(p.count);
      emit('notification:unread-count', p);
    });
    socket.on('data:invalidate', (p: { resource: InvalidateResource }) =>
      emit('data:invalidate', p),
    );

    return () => {
      socket.disconnect();
    };
  }, [user, emit]);

  return (
    <RealtimeContext.Provider value={{ unread, setUnread, on }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime debe usarse dentro de <RealtimeProvider>');
  return ctx;
}

/** Azúcar para suscribirse a un evento de tiempo real dentro de un componente. */
export function useRealtimeEvent<E extends keyof RealtimeEvents>(
  event: E,
  handler: (payload: RealtimeEvents[E]) => void,
): void {
  const { on } = useRealtime();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => on(event, (p) => ref.current(p)), [event, on]);
}
