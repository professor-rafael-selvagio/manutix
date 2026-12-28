'use client';

import { ResetPasswordInputSchema } from '@manutix/shared';
import { KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = ResetPasswordInputSchema.safeParse({ password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Senha inválida.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setError('Configuração do Supabase não encontrada.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } =
        await getSupabaseBrowserClient().auth.updateUser({
          password: parsed.data.password,
        });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      setDone(true);
      setTimeout(() => router.push('/'), 1500);
    } catch {
      setError('Erro ao redefinir a senha.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <Card className="space-y-5">
        <div>
          <CardTitle>Definir nova senha</CardTitle>
          <CardDescription>
            Escolha uma senha com no mínimo 8 caracteres.
          </CardDescription>
        </div>

        {done ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            Senha atualizada com sucesso! Redirecionando...
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="new-pass"
                className="block text-sm font-semibold text-navy"
              >
                Nova senha
              </label>
              <input
                id="new-pass"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Salvando...' : 'Atualizar senha'}</span>
            </Button>
          </form>
        )}

        <div className="text-center text-sm">
          <Link href="/login/" className="font-semibold text-action hover:underline">
            Voltar ao Login
          </Link>
        </div>
      </Card>
    </main>
  );
}
