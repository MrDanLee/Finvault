'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Trash2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  getSubscription,
  getPaymentMethods,
  getPayments,
  cancelSubscription,
  deletePaymentMethod,
  openBillingPortal,
} from '@/lib/api/billing';
import { useAsync } from '@/hooks/use-async';
import { money, date } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AddCardForm } from '@/components/billing/add-card-form';

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activa',
  TRIALING: 'Prueba',
  PAST_DUE: 'Pago pendiente',
  CANCELED: 'Cancelada',
  INCOMPLETE: 'Incompleta',
  INCOMPLETE_EXPIRED: 'Expirada',
  UNPAID: 'Impagada',
};

const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
  SUCCEEDED: { label: 'Pagado', cls: 'text-green-600' },
  PENDING: { label: 'Pendiente', cls: 'text-yellow-600' },
  PROCESSING: { label: 'Procesando', cls: 'text-yellow-600' },
  REQUIRES_ACTION: { label: 'Acción requerida', cls: 'text-yellow-600' },
  FAILED: { label: 'Fallido', cls: 'text-destructive' },
  CANCELED: { label: 'Cancelado', cls: 'text-muted-foreground' },
};

export default function BillingPage() {
  const subscription = useAsync(getSubscription, []);
  const methods = useAsync(getPaymentMethods, []);
  const payments = useAsync(getPayments, []);
  const [showAddCard, setShowAddCard] = useState(false);

  const plan = subscription.data?.plan ?? 'FREE';

  async function handleCancel() {
    try {
      await cancelSubscription();
      toast.success('Suscripción cancelada al final del periodo');
      subscription.reload();
    } catch {
      toast.error('No se pudo cancelar la suscripción');
    }
  }

  async function handleDeleteCard(id: string) {
    try {
      await deletePaymentMethod(id);
      toast.success('Tarjeta eliminada');
      methods.reload();
    } catch {
      toast.error('No se pudo eliminar la tarjeta');
    }
  }

  async function handlePortal() {
    try {
      const url = await openBillingPortal();
      window.location.href = url;
    } catch {
      toast.error('Portal no disponible en esta demo');
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Facturación</h1>

      {/* Plan actual */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Tu plan</CardTitle>
          <Button variant="outline" size="sm" onClick={() => void handlePortal()}>
            <ExternalLink className="h-4 w-4" /> Portal de Stripe
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold">{plan}</p>
              {subscription.data && (
                <p className="text-sm text-muted-foreground">
                  {STATUS_LABELS[subscription.data.status] ?? subscription.data.status}
                  {subscription.data.currentPeriodEnd &&
                    ` · renueva el ${date(subscription.data.currentPeriodEnd)}`}
                  {subscription.data.cancelAtPeriodEnd && ' · se cancelará al final del periodo'}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Link href="/pricing">
                <Button variant="outline">Cambiar plan</Button>
              </Link>
              {subscription.data && !subscription.data.cancelAtPeriodEnd && (
                <Button variant="ghost" onClick={() => void handleCancel()}>
                  Cancelar
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Métodos de pago */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Métodos de pago</CardTitle>
          <Button size="sm" onClick={() => setShowAddCard((v) => !v)}>
            <CreditCard className="h-4 w-4" /> {showAddCard ? 'Cerrar' : 'Añadir tarjeta'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showAddCard && (
            <div className="rounded-lg border p-4">
              <AddCardForm
                onAdded={() => {
                  setShowAddCard(false);
                  methods.reload();
                }}
              />
            </div>
          )}
          {methods.data?.length === 0 && !showAddCard && (
            <p className="text-sm text-muted-foreground">No tienes tarjetas guardadas.</p>
          )}
          {methods.data?.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-lg border px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <CreditCard className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium capitalize">
                    {m.brand} ···· {m.last4}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Caduca {String(m.expMonth).padStart(2, '0')}/{m.expYear}
                    {m.isDefault && ' · Predeterminada'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => void handleDeleteCard(m.id)}
                aria-label="Eliminar tarjeta"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Historial de pagos / facturas */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Historial de pagos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {payments.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">Aún no hay pagos.</p>
          )}
          {payments.data?.map((p) => {
            const s = PAYMENT_STATUS[p.status] ?? { label: p.status, cls: '' };
            return (
              <div
                key={p.id}
                className="flex items-center justify-between border-b py-2 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium">{p.description ?? 'Pago'}</p>
                  <p className="text-xs text-muted-foreground">{date(p.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">
                    {money(p.amountCents, p.currency.toUpperCase())}
                  </p>
                  <p className={`text-xs ${s.cls}`}>{s.label}</p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
