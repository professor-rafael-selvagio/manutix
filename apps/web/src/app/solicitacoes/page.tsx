'use client';

import type { RequestStatus, SolicitacaoResumoDto } from '@manutix/shared';
import { Camera, ChevronRight, Search } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

type FilterTab = 'TODAS' | 'ANDAMENTO' | 'CONCLUIDAS' | 'CANCELADAS';

export default function MinhasSolicitacoesPage() {
  const { profile, loading } = useAuth();
  const [items, setItems] = useState<SolicitacaoResumoDto[]>([]);
  const [tab, setTab] = useState<FilterTab>('TODAS');
  const [search, setSearch] = useState('');
  const [fetching, setFetching] = useState(true);

  const loadList = useCallback(async () => {
    if (!profile) {
      setFetching(false);
      return;
    }
    setFetching(true);
    try {
      const { data } = await getSupabaseBrowserClient()
        .from('solicitacoes')
        .select(
          'id, protocolo, unidade_id, setor_id, local_id, categoria_id, prioridade_id, titulo, status, aberto_em, concluido_em, setores(nome), locais(nome), categorias(nome)',
        )
        .eq('solicitante_id', profile.id)
        .order('aberto_em', { ascending: false });

      const mapped: SolicitacaoResumoDto[] = (data ?? []).map(
        (r: Record<string, unknown>) => {
          const setor = (
            Array.isArray(r.setores) ? r.setores[0] : r.setores
          ) as Record<string, unknown> | undefined;
          const local = (
            Array.isArray(r.locais) ? r.locais[0] : r.locais
          ) as Record<string, unknown> | undefined;
          const cat = (
            Array.isArray(r.categorias) ? r.categorias[0] : r.categorias
          ) as Record<string, unknown> | undefined;

          return {
            id: String(r.id),
            protocolo: String(r.protocolo),
            unidadeId: String(r.unidade_id),
            setorId: String(r.setor_id),
            setorNome: setor ? String(setor.nome ?? '') : undefined,
            localId: String(r.local_id),
            localNome: local ? String(local.nome ?? '') : undefined,
            categoriaId: (r.categoria_id as string | null) ?? null,
            categoriaNome: cat ? String(cat.nome ?? '') : null,
            prioridadeId: (r.prioridade_id as string | null) ?? null,
            titulo: String(r.titulo),
            status: r.status as RequestStatus,
            abertoEm: String(r.aberto_em),
            concluidoEm: (r.concluido_em as string | null) ?? null,
          };
        },
      );
      setItems(mapped);
    } finally {
      setFetching(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (tab === 'ANDAMENTO') {
        if (item.status === 'CONCLUIDA' || item.status === 'CANCELADA') {
          return false;
        }
      } else if (tab === 'CONCLUIDAS' && item.status !== 'CONCLUIDA') {
        return false;
      } else if (tab === 'CANCELADAS' && item.status !== 'CANCELADA') {
        return false;
      }

      if (!q) return true;
      return (
        item.protocolo.toLowerCase().includes(q) ||
        item.titulo.toLowerCase().includes(q) ||
        (item.localNome ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, tab, search]);

  if (loading) {
    return (
      <AppShell title="Minhas Solicitações">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell title="Minhas Solicitações">
        <Card className="space-y-4">
          <CardTitle>Faça login para acompanhar seus chamados</CardTitle>
          <Link href="/login/">
            <Button>Entrar</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Minhas Solicitações"
      subtitle="Acompanhe o andamento das suas ocorrências registradas"
    >
      <div className="space-y-4">
        <Card className="flex flex-col justify-between gap-3 bg-navy text-white sm:flex-row sm:items-center">
          <div>
            <p className="text-base font-bold">Identificou um problema?</p>
            <p className="text-xs text-slate-300">
              Registre em segundos com foto ou vídeo curto pelo celular.
            </p>
          </div>
          <Link href="/solicitacoes/nova/">
            <Button variant="primary">
              <Camera className="h-4 w-4" />
              <span>Registrar Problema</span>
            </Button>
          </Link>
        </Card>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-surface px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por protocolo, título ou local..."
              className="min-h-[44px] flex-1 bg-transparent text-sm text-navy outline-none"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(
              [
                ['TODAS', 'Todas'],
                ['ANDAMENTO', 'Em andamento'],
                ['CONCLUIDAS', 'Concluídas'],
                ['CANCELADAS', 'Canceladas'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`min-h-[40px] whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors ${
                  tab === key
                    ? 'bg-navy text-white'
                    : 'border border-border bg-surface text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {fetching ? (
          <Card>Carregando solicitações...</Card>
        ) : filtered.length === 0 ? (
          <Card className="space-y-2 text-center">
            <CardTitle>Nenhuma solicitação encontrada</CardTitle>
            <CardDescription>
              Clique em &ldquo;Registrar Problema&rdquo; para abrir sua primeira
              solicitação.
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <Link
                key={item.id}
                href={`/solicitacoes/detalhe/?id=${encodeURIComponent(item.id)}`}
                className="block"
              >
                <Card className="flex items-center justify-between gap-3 transition-colors hover:border-action/50">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {item.protocolo}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="truncate text-sm font-bold text-navy">
                      {item.titulo}
                    </p>
                    <p className="truncate text-xs text-slate-600">
                      {[item.setorNome, item.localNome, item.categoriaNome]
                        .filter(Boolean)
                        .join(' · ')}{' '}
                      · {new Date(item.abertoEm).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
