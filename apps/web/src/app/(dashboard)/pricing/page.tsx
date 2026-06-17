'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { getSubscription, subscribeToPlan, type Plan } from '@/lib/api/billing';
import { useAsync } from '@/hooks/use-async';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface PlanDef {
  id: Plan;
  name: string;
  monthly: number;
  annual: number;
  features: string[];
  highlighted?: boolean;
}

const PLANS: PlanDef[] = [
  {
    id: 'FREE',
    name: 'Free',
    monthly: 0,
    annual: 0,
    features: ['1 cuenta', 'Transacciones ilimitadas', 'Presupuestos básicos', 'Soporte comunidad'],
  },
  {
    id: 'PRO',
    name: 'Pro',
    monthly: 9,
    annual: 90,
    features: [
      'Cuentas ilimitadas',
      'Analíticas avanzadas',
      'Alertas personalizadas',
      'Exportación CSV/PDF',
      'Soporte prioritario',
    ],
    highlighted: true,
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    monthly: 29,
    annual: 290,
    features: [
      'Todo lo de Pro',
      'Múltiples usuarios',
      'Reglas de negocio a medida',
      'API dedicada',
      'SLA y soporte 24/7',
    ],
  },
];

export default function PricingPage() {
  const router = useRouter();
  const subscription = useAsync(getSubscription, []);
  const [annual, setAnnual] = useState(false);
  const [pending, setPending] = useState<Plan | null>(null);

  const currentPlan = subscription.data?.plan ?? 'FREE';

  async function choose(plan: Plan) {
    if (plan === 'FREE' || plan === currentPlan) return;
    setPending(plan);
    try {
      await subscribeToPlan(plan);
      toast.success(`Plan ${plan} activado`);
      router.push('/billing');
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      toast.error(
        status === 503
          ? 'Pagos no disponibles en esta demo (Stripe no configurado)'
          : 'No se pudo cambiar de plan',
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Planes y precios</h1>
        <p className="mt-2 text-muted-foreground">Elige el plan que mejor se adapta a ti.</p>

        <div className="mt-6 inline-flex items-center gap-3 rounded-full border p-1 text-sm">
          <button
            onClick={() => setAnnual(false)}
            className={`rounded-full px-4 py-1.5 ${!annual ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
          >
            Mensual
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={`rounded-full px-4 py-1.5 ${annual ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
          >
            Anual <span className="text-green-600">-17%</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {PLANS.map((plan) => {
          const price = annual ? plan.annual : plan.monthly;
          const isCurrent = plan.id === currentPlan;
          return (
            <Card
              key={plan.id}
              className={plan.highlighted ? 'border-primary shadow-lg ring-1 ring-primary' : ''}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  {plan.name}
                  {plan.highlighted && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                      Popular
                    </span>
                  )}
                </CardTitle>
                <div className="mt-2">
                  <span className="text-4xl font-bold">${price}</span>
                  <span className="text-muted-foreground">/{annual ? 'año' : 'mes'}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-green-600" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={plan.highlighted ? 'default' : 'outline'}
                  disabled={isCurrent || plan.id === 'FREE' || pending !== null}
                  onClick={() => void choose(plan.id)}
                >
                  {isCurrent
                    ? 'Plan actual'
                    : plan.id === 'FREE'
                      ? 'Gratis'
                      : pending === plan.id
                        ? 'Procesando…'
                        : 'Elegir plan'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
