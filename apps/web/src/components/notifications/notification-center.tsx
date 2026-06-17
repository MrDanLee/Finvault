'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { date as fmtDate } from '@/lib/format';
import { useRealtime, useRealtimeEvent } from '@/lib/realtime';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  type AppNotification,
} from '@/lib/api/notifications';

export function NotificationCenter() {
  const router = useRouter();
  const { unread, setUnread } = useRealtime();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Las notificaciones nuevas llegan por WebSocket: las añadimos arriba del todo
  // si el panel está abierto (el contador lo gestiona el provider de tiempo real).
  useRealtimeEvent('notification:new', (n) => {
    setItems((prev) => [n, ...prev.filter((i) => i.id !== n.id)]);
  });

  // Cerrar al hacer click fuera del panel.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const loadList = useCallback(() => {
    setLoading(true);
    getNotifications()
      .then((res) => setItems(res.notifications))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  }

  async function handleOpenItem(n: AppNotification) {
    if (!n.read) {
      await markNotificationRead(n.id);
      setItems((prev) => prev.map((i) => (i.id === n.id ? { ...i, read: true } : i)));
      setUnread((c) => Math.max(0, c - 1));
    }
    if (n.link) {
      setOpen(false);
      router.push(n.link);
    }
  }

  async function handleMarkAll() {
    await markAllNotificationsRead();
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
    setUnread(0);
  }

  async function handleDelete(e: React.MouseEvent, n: AppNotification) {
    e.stopPropagation();
    await deleteNotification(n.id);
    setItems((prev) => prev.filter((i) => i.id !== n.id));
    if (!n.read) setUnread((c) => Math.max(0, c - 1));
  }

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label="Notificaciones" onClick={toggle}>
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Button>

      {open && (
        <div
          ref={panelRef}
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-lg border bg-card shadow-lg"
        >
          <div className="flex items-center justify-between border-b px-4 py-2">
            <span className="text-sm font-semibold">Notificaciones</span>
            {unread > 0 && (
              <button
                onClick={() => void handleMarkAll()}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <Check className="h-3 w-3" /> Marcar todas
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Cargando…</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No tienes notificaciones
              </p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => void handleOpenItem(n)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleOpenItem(n)}
                  className={`group flex cursor-pointer items-start gap-2 border-b px-4 py-3 last:border-0 hover:bg-accent ${
                    n.read ? 'opacity-60' : ''
                  }`}
                >
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{fmtDate(n.createdAt)}</p>
                  </div>
                  <button
                    onClick={(e) => void handleDelete(e, n)}
                    aria-label="Eliminar"
                    className="opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground hover:text-red-500" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
