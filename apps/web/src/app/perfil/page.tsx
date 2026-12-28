'use client';

import { UpdateProfileSchema, USER_ROLE_LABELS } from '@manutix/shared';
import { LogOut, Save } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function PerfilPage() {
  const router = useRouter();
  const { profile, loading, refreshProfile, signOut } = useAuth();
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cargo, setCargo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setNome(profile.nome);
      setTelefone(profile.telefone ?? '');
      setCargo(profile.cargo ?? '');
    }
  }, [profile]);

  if (loading) {
    return (
      <AppShell title="Meu Perfil">
        <Card>Carregando dados da conta...</Card>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell title="Meu Perfil">
        <Card className="space-y-4">
          <CardTitle>Sessão não autenticada</CardTitle>
          <CardDescription>
            Faça login para consultar seu número funcional (SN) e gerenciar seus
            dados.
          </CardDescription>
          <Link href="/login/">
            <Button>Entrar</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);

    const parsed = UpdateProfileSchema.safeParse({
      nome,
      telefone: telefone || null,
      cargo: cargo || null,
    });
    if (!parsed.success) {
      setErr(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }

    setSaving(true);
    try {
      const { error: updateErr } = await getSupabaseBrowserClient()
        .from('usuarios')
        .update({
          nome: parsed.data.nome,
          telefone: parsed.data.telefone ?? null,
          cargo: parsed.data.cargo ?? null,
        })
        .eq('id', profile.id);

      if (updateErr) {
        setErr(updateErr.message);
        return;
      }
      await refreshProfile();
      setMsg('Perfil atualizado com sucesso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Meu Perfil"
      subtitle="Identificação funcional e vínculos de acesso"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <CardTitle>Dados do Colaborador</CardTitle>
            <CardDescription>
              Seu SN e e-mail corporativo são identificadores únicos.
            </CardDescription>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-canvas p-3.5 text-sm">
            <div>
              <p className="text-xs text-slate-500">SN Funcional</p>
              <p className="font-mono font-bold text-navy">{profile.sn}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">E-mail</p>
              <p className="truncate font-medium text-navy">{profile.email}</p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
            <div className="space-y-1">
              <label
                htmlFor="pf-nome"
                className="block text-sm font-semibold text-navy"
              >
                Nome completo
              </label>
              <input
                id="pf-nome"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pf-tel"
                className="block text-sm font-semibold text-navy"
              >
                Telefone / Ramal
              </label>
              <input
                id="pf-tel"
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(11) 99999-9999"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="pf-cargo"
                className="block text-sm font-semibold text-navy"
              >
                Cargo / Área
              </label>
              <input
                id="pf-cargo"
                type="text"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                placeholder="Ex.: Técnico de Manutenção"
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
              />
            </div>

            {err && (
              <p className="text-sm font-medium text-red-700">{err}</p>
            )}
            {msg && (
              <p className="text-sm font-medium text-emerald-700">{msg}</p>
            )}

            <Button type="submit" fullWidth disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Salvando...' : 'Salvar alterações'}</span>
            </Button>
          </form>
        </Card>

        <Card className="flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <CardTitle>Permissões por Unidade</CardTitle>
            <CardDescription>
              Perfis atribuídos ao seu cadastro institucional.
            </CardDescription>
            <ul className="space-y-2">
              {profile.vinculos
                .filter((v) => v.ativo)
                .map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-navy">
                      {v.unidadeCodigo} — {v.unidadeNome}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800">
                      {USER_ROLE_LABELS[v.perfil]}
                    </span>
                  </li>
                ))}
            </ul>
          </div>

          <Button
            variant="outline"
            fullWidth
            onClick={() =>
              void signOut().then(() => {
                router.push('/login/');
              })
            }
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Encerrar sessão</span>
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}
