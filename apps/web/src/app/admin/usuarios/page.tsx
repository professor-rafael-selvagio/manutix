'use client';

import {
  USER_ROLES,
  USER_ROLE_LABELS,
  type UserRole,
  type UsuarioAdminDto,
} from '@manutix/shared';
import { Plus, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function AdminUsuariosPage() {
  const { isGestor, selectedUnidadeId, profile, loading } = useAuth();
  const [usuarios, setUsuarios] = useState<UsuarioAdminDto[]>([]);
  const [query, setQuery] = useState('');
  const [selectedRoleByUser, setSelectedRoleByUser] = useState<
    Record<string, UserRole>
  >({});
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!selectedUnidadeId) return;
    setError(null);
    const supabase = getSupabaseBrowserClient();

    const { data: vinculosData, error: vErr } = await supabase
      .from('usuario_perfis_unidade')
      .select('id, usuario_id, unidade_id, ativo, perfis(codigo), unidades(codigo, nome)')
      .eq('unidade_id', selectedUnidadeId);

    if (vErr) {
      setError(vErr.message);
      return;
    }

    const userIds = Array.from(
      new Set(
        (vinculosData ?? []).map((v: Record<string, unknown>) =>
          String(v.usuario_id),
        ),
      ),
    );
    if (userIds.length === 0) {
      setUsuarios([]);
      return;
    }

    const { data: usersData, error: uErr } = await supabase
      .from('usuarios')
      .select('id, sn, nome, email, telefone, cargo, ativo')
      .in('id', userIds)
      .order('nome', { ascending: true });

    if (uErr) {
      setError(uErr.message);
      return;
    }

    const mapped: UsuarioAdminDto[] = (usersData ?? []).map(
      (u: Record<string, unknown>) => ({
        id: String(u.id),
        sn: String(u.sn),
        nome: String(u.nome),
        email: String(u.email),
        telefone: (u.telefone as string | null) ?? null,
        cargo: (u.cargo as string | null) ?? null,
        ativo: Boolean(u.ativo),
        vinculos: (vinculosData ?? [])
          .filter((v: Record<string, unknown>) => v.usuario_id === u.id)
          .map((v: Record<string, unknown>) => {
            const pObj = (v.perfis ?? {}) as Record<string, unknown>;
            const unObj = (v.unidades ?? {}) as Record<string, unknown>;
            return {
              id: String(v.id),
              unidadeId: String(v.unidade_id),
              unidadeCodigo: String(unObj.codigo ?? ''),
              unidadeNome: String(unObj.nome ?? ''),
              perfil: pObj.codigo as UserRole,
              ativo: Boolean(v.ativo),
            };
          }),
      }),
    );

    setUsuarios(mapped);
  }, [selectedUnidadeId]);

  useEffect(() => {
    if (isGestor) {
      void loadUsers();
    }
  }, [isGestor, loadUsers]);

  if (loading) {
    return (
      <AppShell title="Usuários e Permissões">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!isGestor) {
    return (
      <AppShell title="Usuários e Permissões">
        <Card>
          <CardTitle>Acesso restrito</CardTitle>
          <CardDescription>
            Esta área é exclusiva do perfil Gestor de Manutenção.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  const handleAddRole = async (usuarioId: string) => {
    if (!selectedUnidadeId) return;
    const role = selectedRoleByUser[usuarioId] ?? 'MANUTENCAO';
    setError(null);
    const supabase = getSupabaseBrowserClient();

    const { data: perfilRow, error: pErr } = await supabase
      .from('perfis')
      .select('id')
      .eq('codigo', role)
      .single();

    if (pErr || !perfilRow) {
      setError('Perfil não encontrado.');
      return;
    }

    const { error: upErr } = await supabase
      .from('usuario_perfis_unidade')
      .upsert(
        {
          usuario_id: usuarioId,
          perfil_id: perfilRow.id,
          unidade_id: selectedUnidadeId,
          ativo: true,
        },
        { onConflict: 'usuario_id,perfil_id,unidade_id' },
      );

    if (upErr) {
      setError(upErr.message);
      return;
    }
    await loadUsers();
  };

  const handleRemoveVinculo = async (
    usuarioId: string,
    vinculoId: string,
    perfil: UserRole,
  ) => {
    if (usuarioId === profile?.id && perfil === 'GESTOR') {
      setError('Não é permitido remover seu próprio acesso de Gestor.');
      return;
    }
    await getSupabaseBrowserClient()
      .from('usuario_perfis_unidade')
      .update({ ativo: false })
      .eq('id', vinculoId);
    await loadUsers();
  };

  const handleToggleAtivo = async (usuarioId: string, current: boolean) => {
    if (usuarioId === profile?.id) {
      setError('Não é permitido desativar a própria conta.');
      return;
    }
    await getSupabaseBrowserClient()
      .from('usuarios')
      .update({ ativo: !current })
      .eq('id', usuarioId);
    await loadUsers();
  };

  const filtered = usuarios.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.nome.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.sn.includes(q)
    );
  });

  return (
    <AppShell
      title="Usuários e Permissões"
      subtitle="Gerencie colaboradores e perfis na unidade ativa"
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <Card className="flex items-center gap-2 p-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome, e-mail ou SN (7 dígitos)..."
            className="min-h-[40px] flex-1 bg-transparent text-sm text-navy outline-none"
          />
        </Card>

        <div className="space-y-3">
          {filtered.map((u) => (
            <Card key={u.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-navy">
                    <Users className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-navy">{u.nome}</p>
                    <p className="text-xs text-slate-600">
                      <span className="font-mono font-bold">SN {u.sn}</span> ·{' '}
                      {u.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleAtivo(u.id, u.ativo)}
                  className="rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-navy"
                >
                  {u.ativo ? 'Conta Ativa' : 'Conta Inativa'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {u.vinculos
                  .filter((v) => v.ativo)
                  .map((v) => (
                    <span
                      key={v.id}
                      className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800"
                    >
                      <span>{USER_ROLE_LABELS[v.perfil]}</span>
                      <button
                        type="button"
                        aria-label={`Remover perfil ${v.perfil}`}
                        onClick={() =>
                          void handleRemoveVinculo(u.id, v.id, v.perfil)
                        }
                        className="ml-1 text-indigo-500 hover:text-red-700"
                      >
                        ×
                      </button>
                    </span>
                  ))}
              </div>

              <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row">
                <select
                  aria-label={`Adicionar perfil para ${u.nome}`}
                  value={selectedRoleByUser[u.id] ?? 'MANUTENCAO'}
                  onChange={(e) =>
                    setSelectedRoleByUser((prev) => ({
                      ...prev,
                      [u.id]: e.target.value as UserRole,
                    }))
                  }
                  className="min-h-[44px] flex-1 rounded-xl border border-border bg-surface px-3 text-sm"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {USER_ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <Button
                  variant="outline"
                  onClick={() => void handleAddRole(u.id)}
                >
                  <Plus className="h-4 w-4" />
                  <span>Conceder Perfil</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
