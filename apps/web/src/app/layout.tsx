import type { Metadata, Viewport } from 'next';
import { PwaRegister } from '@/components/pwa-register';
import { AuthProvider } from '@/contexts/auth-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Manutix — Gestão inteligente de manutenção',
  description:
    'Identifique. Registre. Resolva. Plataforma Mobile-First de solicitações e serviços de manutenção.',
  manifest: 'manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F172A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-canvas font-sans text-navy antialiased">
        <AuthProvider>
          {children}
          <PwaRegister />
        </AuthProvider>
      </body>
    </html>
  );
}
