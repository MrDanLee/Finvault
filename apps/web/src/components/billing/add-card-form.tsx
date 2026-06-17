'use client';

import { useState, useEffect } from 'react';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { toast } from 'sonner';
import { getStripe, isStripeConfigured } from '@/lib/stripe';
import { createSetupIntent } from '@/lib/api/billing';
import { Button } from '@/components/ui/button';

/**
 * Formulario seguro para guardar una tarjeta con Stripe Elements. El número de
 * tarjeta lo renderiza y procesa Stripe dentro de un iframe: NUNCA pasa por
 * nuestro frontend ni por nuestro backend (PCI compliance).
 */
function CardForm({ onAdded }: { onAdded: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    try {
      const { error } = await stripe.confirmSetup({ elements, redirect: 'if_required' });
      if (error) {
        toast.error(error.message ?? 'No se pudo guardar la tarjeta');
      } else {
        toast.success('Tarjeta guardada');
        onAdded();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <PaymentElement />
      <Button type="submit" className="w-full" disabled={!stripe || submitting}>
        {submitting ? 'Guardando…' : 'Guardar tarjeta'}
      </Button>
    </form>
  );
}

export function AddCardForm({ onAdded }: { onAdded: () => void }) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isStripeConfigured) return;
    createSetupIntent()
      .then((r) => setClientSecret(r.clientSecret))
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } }).response?.status;
        setError(
          status === 503
            ? 'Pagos no disponibles en esta demo.'
            : 'No se pudo iniciar el formulario.',
        );
      });
  }, []);

  if (!isStripeConfigured) {
    return (
      <p className="text-sm text-muted-foreground">
        Stripe no está configurado en esta demo. Añade tu clave publicable para activar los pagos.
      </p>
    );
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!clientSecret) return <p className="text-sm text-muted-foreground">Cargando…</p>;

  const stripePromise = getStripe();
  if (!stripePromise) return null;

  return (
    <Elements stripe={stripePromise} options={{ clientSecret }}>
      <CardForm onAdded={onAdded} />
    </Elements>
  );
}
