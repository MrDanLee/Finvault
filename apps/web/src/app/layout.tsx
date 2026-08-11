import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/lib/auth-context';
import { QueryProvider } from '@/lib/query-client';
import { I18nProvider } from '@/lib/i18n';
import { ServiceWorkerRegister } from '@/components/service-worker-register';
import './globals.css';

const title = 'FinVault — Gestión inteligente de tu dinero';
const description =
  'Cuentas, presupuestos, analíticas en tiempo real y pagos seguros con Stripe. Tu fintech personal.';

export const metadata: Metadata = {
  title: { default: title, template: '%s · FinVault' },
  description,
  keywords: ['fintech', 'finanzas personales', 'presupuestos', 'pagos', 'Stripe', 'analíticas'],
  applicationName: 'FinVault',
  // PWA: manifest e iconos para poder "instalar" la app en el móvil.
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
  appleWebApp: { capable: true, title: 'FinVault', statusBarStyle: 'black-translucent' },
  // Open Graph: preview bonita al compartir en redes/mensajería.
  openGraph: {
    type: 'website',
    siteName: 'FinVault',
    title,
    description,
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0a0a0a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <I18nProvider>
              <AuthProvider>{children}</AuthProvider>
            </I18nProvider>
          </QueryProvider>
          <Toaster richColors closeButton position="bottom-right" />
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
