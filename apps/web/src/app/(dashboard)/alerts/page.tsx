'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  getAlerts,
  createAlert,
  updateAlert,
  deleteAlert,
  type AlertType,
  type AlertChannel,
} from '@/lib/api/alerts';
import { useAsync } from '@/hooks/use-async';
import { money } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';

const TYPE_LABELS: Record<AlertType, string> = {
  SPEND_OVER: 'Gasto superior a',
  INCOME_OVER: 'Ingreso superior a',
  BALANCE_UNDER: 'Saldo por debajo de',
};

const CHANNEL_LABELS: Record<AlertChannel, string> = {
  PUSH: 'En la app',
  EMAIL: 'Email',
};

export default function AlertsPage() {
  const alerts = useAsync(getAlerts, []);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<AlertType>('SPEND_OVER');
  const [threshold, setThreshold] = useState('');
  const [channels, setChannels] = useState<AlertChannel[]>(['PUSH']);
  const [submitting, setSubmitting] = useState(false);

  function toggleChannel(ch: AlertChannel) {
    setChannels((prev) => (prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]));
  }

  async function submit() {
    if (!threshold || channels.length === 0) return;
    setSubmitting(true);
    try {
      await createAlert({
        type,
        thresholdCents: Math.round(parseFloat(threshold) * 100),
        channels,
      });
      setOpen(false);
      setThreshold('');
      setChannels(['PUSH']);
      toast.success('Alerta creada');
      alerts.reload();
    } catch {
      toast.error('No se pudo crear la alerta');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleEnabled(id: string, enabled: boolean) {
    await updateAlert(id, { enabled });
    alerts.reload();
  }

  async function remove(id: string) {
    await deleteAlert(id);
    toast.success('Alerta eliminada');
    alerts.reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Alertas</h1>
          <p className="text-sm text-muted-foreground">
            Recibe avisos cuando ocurra algo importante en tus finanzas.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> Nueva alerta
        </Button>
      </div>

      <div className="space-y-3">
        {alerts.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Aún no has configurado alertas.</p>
        )}
        {alerts.data?.map((a) => (
          <Card key={a.id}>
            <CardContent className="flex items-center justify-between gap-4 py-4">
              <div>
                <p className="font-medium">
                  {TYPE_LABELS[a.type]} {money(a.thresholdCents)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {a.channels.map((c) => CHANNEL_LABELS[c]).join(' · ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={a.enabled}
                    onChange={(e) => void toggleEnabled(a.id, e.target.checked)}
                  />
                  {a.enabled ? 'Activa' : 'Pausada'}
                </label>
                <button
                  onClick={() => void remove(a.id)}
                  aria-label="Eliminar alerta"
                  className="text-muted-foreground hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border bg-card p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="mb-4 text-lg font-semibold">Nueva alerta</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="type">Condición</Label>
                <select
                  id="type"
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={type}
                  onChange={(e) => setType(e.target.value as AlertType)}
                >
                  {(Object.keys(TYPE_LABELS) as AlertType[]).map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="threshold">Importe</Label>
                <Input
                  id="threshold"
                  type="number"
                  step="0.01"
                  min="0"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Canales</Label>
                <div className="flex gap-4">
                  {(Object.keys(CHANNEL_LABELS) as AlertChannel[]).map((ch) => (
                    <label key={ch} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={channels.includes(ch)}
                        onChange={() => toggleChannel(ch)}
                      />
                      {CHANNEL_LABELS[ch]}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={() => void submit()} disabled={submitting}>
                  {submitting ? 'Guardando…' : 'Crear'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
