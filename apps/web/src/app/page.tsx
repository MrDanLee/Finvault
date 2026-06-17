import Link from 'next/link';
import { ArrowRight, BarChart3, Bell, CreditCard, ShieldCheck, Wallet, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

const FEATURES = [
  {
    icon: Wallet,
    title: 'Cuentas y transacciones',
    desc: 'Controla todo tu dinero en un solo lugar, en tiempo real.',
  },
  {
    icon: BarChart3,
    title: 'Analíticas potentes',
    desc: 'Gráficas, tendencias y presupuestos que entiendes de un vistazo.',
  },
  {
    icon: Bell,
    title: 'Alertas en tiempo real',
    desc: 'Avisos al instante cuando algo importante pasa con tu dinero.',
  },
  {
    icon: CreditCard,
    title: 'Pagos con Stripe',
    desc: 'Suscripciones y pagos seguros con estándar bancario.',
  },
  {
    icon: ShieldCheck,
    title: 'Seguridad real',
    desc: 'Cifrado, 2FA-ready, auditoría y cumplimiento desde el día uno.',
  },
  {
    icon: Zap,
    title: 'Rápido y offline',
    desc: 'PWA con caché inteligente: vuela incluso con mala conexión.',
  },
];

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 md:px-10">
        <div className="flex items-center gap-2 text-lg font-bold">
          <span aria-hidden>🏦</span> FinVault
        </div>
        <div className="flex items-center gap-2">
          <Link href="/login">
            <Button variant="ghost">Iniciar sesión</Button>
          </Link>
          <Link href="/register">
            <Button>Empezar gratis</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto flex max-w-3xl flex-1 flex-col items-center justify-center gap-6 px-6 py-20 text-center">
        <span className="rounded-full border px-3 py-1 text-xs text-muted-foreground">
          Tus finanzas, bajo control
        </span>
        <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
          La forma <span className="text-primary">inteligente</span> de gestionar tu dinero
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          FinVault reúne cuentas, presupuestos, analíticas en tiempo real y pagos seguros en una
          sola app rápida y elegante.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/register">
            <Button size="lg" className="gap-2">
              Crear cuenta gratis <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/pricing">
            <Button size="lg" variant="outline">
              Ver planes
            </Button>
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/30 px-6 py-16 md:px-10">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-10 text-center text-2xl font-bold">Todo lo que necesitas</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-xl border bg-card p-6 transition-shadow hover:shadow-md"
              >
                <Icon className="mb-3 h-8 w-8 text-primary" />
                <h3 className="mb-1 font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="px-6 py-20 text-center">
        <h2 className="text-3xl font-bold">Empieza hoy, es gratis</h2>
        <p className="mt-2 text-muted-foreground">Sin tarjeta. Crea tu cuenta en segundos.</p>
        <Link href="/register" className="mt-6 inline-block">
          <Button size="lg" className="gap-2">
            Crear cuenta <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </section>

      <footer className="border-t px-6 py-8 text-center text-sm text-muted-foreground">
        © 2026 FinVault · Hecho con TypeScript, Next.js y Fastify.
      </footer>
    </main>
  );
}
