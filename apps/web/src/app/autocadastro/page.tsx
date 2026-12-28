'use client';

import {
  AutoRegisterInputSchema,
  type PublicUnidadeDto,
} from '@manutix/shared';
import { CheckCircle2, UserPlus, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';

export default function AutoCadastroPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [unidades, setUnidades] = useState<PublicUnidadeDto[]>([]);
  const [unidadeId, setUnidadeId] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [sn, setSn] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = getSupabaseBrowserClient();
    void supabase.rpc('listar_unidades_autocadastro').then(({ data }) => {
      const list = (data ?? []).map((row: Record<string, unknown>) => ({
        id: String(row.id),
        codigo: String(row.codigo),
        nome: String(row.nome),
        dominiosEmailPermitidos: Array.isArray(row.dominios_email_permitidos)
          ? (row.dominios_email_permitidos as string[])
          : [],
      }));
      setUnidades(list);
      if (list[0]) {
        setUnidadeId(list[0].id);
      }
    });
  }, []);

  const selectedUnidade = useMemo(
    () => unidades.find((u) => u.id === unidadeId) ?? null,
    [unidades, unidadeId],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsed = AutoRegisterInputSchema.safeParse({
      nome,
      email,
      sn,
      unidadeId,
      password,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Verifique os campos.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setError('Configuração do Supabase não encontrada.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();

      const { data: validacao, error: valErr } = await supabase.rpc(
        'validar_autocadastro',
        {
          p_sn: parsed.data.sn,
          p_email: parsed.data.email,
          p_unidade_id: parsed.data.unidadeId,
        },
      );

      if (valErr) {
        setError('Erro ao validar dados de cadastro.');
        return;
      }

      const valResult = (validacao ?? {}) as {
        valido?: boolean;
        erro?: string | null;
      };
      if (!valResult.valido) {
        setError(valResult.erro ?? 'Dados não autorizados para cadastro.');
        return;
      }

      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            nome: parsed.data.nome,
            sn: parsed.data.sn,
            unidade_id: parsed.data.unidadeId,
          },
        },
      });

      if (signUpErr) {
        setError(signUpErr.message || 'Não foi possível concluir o cadastro.');
        return;
      }

      if (signUpData.session) {
        await refreshProfile();
        router.push('/');
        return;
      }

      setSuccessMsg(
        'Cadastro realizado! Verifique seu e-mail corporativo para confirmar a conta e acessar o Manutix.',
      );
    } catch {
      setError('Falha de comunicação ao realizar o auto-cadastro.');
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
            Auto-Cadastro Corporativo (Solicitante)
          </p>
        </div>
      </div>

      <Card className="space-y-5">
        <div>
          <CardTitle>Criar conta com Número Funcional (SN)</CardTitle>
          <CardDescription>
            Informe seu nome, e-mail corporativo e SN de 7 dígitos numéricos.
          </CardDescription>
        </div>

        {successMsg ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
            <Link href="/login/">
              <Button fullWidth>Ir para Login</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="reg-unidade"
                className="block text-sm font-semibold text-navy"
              >
                Unidade
              </label>
              <select
                id="reg-unidade"
                required
                value={unidadeId}
                onChange={(e) => setUnidadeId(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
              >
                {unidades.length === 0 && (
                  <option value="">Carregando unidades...</option>
                )}
                {unidades.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.codigo} — {u.nome}
                  </option>
                ))}
              </select>
              {selectedUnidade &&
                selectedUnidade.dominiosEmailPermitidos.length > 0 && (
                  <p className="text-xs text-slate-500">
                    Domínios aceitos:{' '}
                    {selectedUnidade.dominiosEmailPermitidos
                      .map((d) => `@${d}`)
                      .join(', ')}
                  </p>
                )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-nome"
                className="block text-sm font-semibold text-navy"
              >
                Nome completo
              </label>
              <input
                id="reg-nome"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Maria Oliveira"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-sn"
                className="block text-sm font-semibold text-navy"
              >
                SN (Número Funcional — 7 dígitos)
              </label>
              <input
                id="reg-sn"
                type="text"
                inputMode="numeric"
                pattern="\d{7}"
                maxLength={7}
                required
                value={sn}
                onChange={(e) =>
                  setSn(e.target.value.replace(/\D/g, '').slice(0, 7))
                }
                placeholder="0000000"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 font-mono text-sm tracking-wider text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-email"
                className="block text-sm font-semibold text-navy"
              >
                E-mail corporativo
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@empresa.com.br"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-action focus:ring-2 focus:ring-action/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-password"
                className="block text-sm font-semibold text-navy"
              >
                Senha (mínimo 8 caracteres)
              </label>
              <input
                id="reg-password"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Crie uma senha segura"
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
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Cadastrando...' : 'Concluir Cadastro'}</span>
            </Button>
          </form>
        )}

        <div className="border-t border-border pt-4 text-center text-sm text-slate-600">
          Já possui conta?{' '}
          <Link
            href="/login/"
            className="font-semibold text-action hover:underline"
          >
            Fazer login
          </Link>
        </div>
      </Card>
    </main>
  );
}
