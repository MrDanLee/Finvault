import { loadStripe, type Stripe } from '@stripe/stripe-js';

/**
 * Carga el SDK de Stripe.js en el navegador (singleton).
 *
 * La clave publicable es pública por diseño (no es secreta). Si no está
 * configurada, devolvemos null y la UI muestra un aviso en vez de romperse.
 */
const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

let stripePromise: Promise<Stripe | null> | null = null;

export function getStripe(): Promise<Stripe | null> | null {
  if (!publishableKey) return null;
  stripePromise ??= loadStripe(publishableKey);
  return stripePromise;
}

export const isStripeConfigured = Boolean(publishableKey);
