'use client';

import { Loader2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PaymentRecord } from '@/lib/api/billing';

type Status = PaymentRecord['status'];

const CONFIG: Record<Status, { label: string; cls: string; icon: typeof Loader2; spin?: boolean }> =
  {
    PENDING: { label: 'Pendiente', cls: 'text-yellow-600', icon: Loader2, spin: true },
    PROCESSING: { label: 'Procesando…', cls: 'text-yellow-600', icon: Loader2, spin: true },
    REQUIRES_ACTION: { label: 'Acción requerida', cls: 'text-yellow-600', icon: AlertTriangle },
    SUCCEEDED: { label: 'Pagado', cls: 'text-green-600', icon: CheckCircle2 },
    FAILED: { label: 'Fallido', cls: 'text-destructive', icon: XCircle },
    CANCELED: { label: 'Cancelado', cls: 'text-muted-foreground', icon: XCircle },
  };

/** Insignia compacta con icono y color según el estado del pago. */
export function PaymentStatusBadge({ status }: { status: Status }) {
  const c = CONFIG[status];
  const Icon = c.icon;
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${c.cls}`}>
      <Icon className={`h-3.5 w-3.5 ${c.spin ? 'animate-spin' : ''}`} />
      {c.label}
    </span>
  );
}

/**
 * Feedback grande de un pago en curso: spinner mientras procesa, check verde si
 * tiene éxito, y error con botón de reintentar si falla. Reduce la ansiedad del
 * usuario mostrando siempre qué está pasando.
 */
export function PaymentFeedback({ status, onRetry }: { status: Status; onRetry?: () => void }) {
  const c = CONFIG[status];
  const Icon = c.icon;
  const isFailed = status === 'FAILED' || status === 'CANCELED';

  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Icon className={`h-12 w-12 ${c.cls} ${c.spin ? 'animate-spin' : ''}`} />
      <p className={`font-medium ${c.cls}`}>{c.label}</p>
      {status === 'SUCCEEDED' && (
        <p className="text-sm text-muted-foreground">Tu pago se procesó correctamente.</p>
      )}
      {isFailed && onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}
