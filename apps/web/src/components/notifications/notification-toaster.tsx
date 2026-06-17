'use client';

import { toast } from 'sonner';
import { useRealtimeEvent } from '@/lib/realtime';
import type { AppNotification } from '@/lib/api/notifications';

/**
 * Muestra un toast cuando llega una notificación por WebSocket. El estilo del
 * toast depende del tipo/prioridad: éxito para una meta alcanzada, advertencia
 * para alertas de prioridad alta, e informativo para el resto.
 *
 * No renderiza nada: solo escucha eventos. Va dentro del RealtimeProvider.
 */
export function NotificationToaster() {
  useRealtimeEvent('notification:new', (n: AppNotification) => {
    const options = { description: n.message };
    if (n.type === 'GOAL_REACHED') {
      toast.success(n.title, options);
    } else if (n.priority === 'HIGH' || n.type === 'BUDGET_ALERT' || n.type === 'SECURITY') {
      toast.warning(n.title, options);
    } else {
      toast(n.title, options);
    }
  });

  return null;
}
