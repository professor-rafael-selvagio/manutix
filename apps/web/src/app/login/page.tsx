'use client';

import { LoginInputSchema } from '@manutix/shared';
import { LogIn, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = LoginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setError('Configuração do Supabase não encontrada neste ambiente.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (authError) {
        setError('E-mail ou senha inválidos, ou conta ainda não confirmada.');
        return;
      }

      await refreshProfile();
      router.push('/');
    } catch {
      setError('Falha ao conectar com o serviço de autenticação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy text-white">
          <Wrench className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-xl font-bold text-navy">Manutix</h1>
          <p className="text-xs text-slate-600">
            Identifique. Registre. Resolva.
          </p>
        </div>
      </div>

      <Card className="space-y-5">
        <div>
          <CardTitle>Entrar na plataforma</CardTitle>
          <CardDescription>
            Acesse com seu e-mail corporativo e senha.
          </CardDescription>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-sm font-semibold text-navy"
            >
              E-mail corporativo
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com.br"
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-navy"
              >
                Senha
              </label>
              <Link
                href="/recuperar-senha/"
                className="text-xs font-semibold text-action hover:underline"
              >
                Esqueci minha senha
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <Button type="submit" fullWidth disabled={submitting}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
          </Button>
        </form>

        <div className="border-t border-border pt-4 text-center text-sm text-slate-600">
          Primeiro acesso?{' '}
          <Link
            href="/autocadastro/"
            className="font-semibold text-action hover:underline"
          >
            Criar conta com seu SN
          </Link>
        </div>
      </Card>
    </main>
  );
}
