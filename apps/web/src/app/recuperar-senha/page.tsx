'use client';

import { ForgotPasswordInputSchema } from '@manutix/shared';
import { Mail } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = ForgotPasswordInputSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'E-mail inválido.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setError('Configuração do Supabase não encontrada.');
      return;
    }

    setSubmitting(true);
    try {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      const redirectTo = `${window.location.origin}${basePath}/redefinir-senha/`;
      const { error: resetErr } =
        await getSupabaseBrowserClient().auth.resetPasswordForEmail(
          parsed.data.email,
          { redirectTo },
        );

      if (resetErr) {
        setError(resetErr.message);
        return;
      }
      setSent(true);
    } catch {
      setError('Não foi possível enviar o e-mail de recuperação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <Card className="space-y-5">
        <div>
          <CardTitle>Recuperar senha</CardTitle>
          <CardDescription>
            Enviaremos um link seguro para seu e-mail corporativo.
          </CardDescription>
        </div>

        {sent ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              Se o e-mail estiver cadastrado, você receberá as instruções de
              redefinição em instantes.
            </div>
            <Link href="/login/">
              <Button fullWidth>Voltar ao Login</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="rec-email"
                className="block text-sm font-semibold text-navy"
              >
                E-mail corporativo
              </label>
              <input
                id="rec-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@empresa.com.br"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {error}
              </div>
            )}

            <Button type="submit" fullWidth disabled={submitting}>
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Enviando...' : 'Enviar link'}</span>
            </Button>
          </form>
        )}

        <div className="text-center text-sm">
          <Link href="/login/" className="font-semibold text-action hover:underline">
            Voltar para Login
          </Link>
        </div>
      </Card>
    </main>
  );
}
