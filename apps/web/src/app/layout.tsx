import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FinVault',
  description: 'Sistema Fintech de Pagos y Analíticas',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
