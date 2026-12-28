'use client';

import {
  isSolicitacaoAtrasada,
  PRIORITY_META,
  type PriorityCode,
  type RequestStatus,
  type SolicitacaoGestaoItemDto,
} from '@manutix/shared';
import { AlertTriangle, ChevronRight, Hand, Wrench } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

type FilaTab = 'MEUS' | 'DISPONIVEIS' | 'HISTORICO';

export default function ManutencaoFilaPage() {
  const { profile, selectedUnidadeId, isManutencao, loading } = useAuth();
  const [aba, setAba] = useState<FilaTab>('MEUS');
  const [items, setItems] = useState<
    Array<SolicitacaoGestaoItemDto & { _peso: number }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadFila = useCallback(async () => {
    if (!profile || !selectedUnidadeId || !isManutencao) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      let query = supabase
        .from('solicitacoes')
        .select(
          'id, protocolo, unidade_id, setor_id, local_id, solicitante_id, categoria_id, prioridade_id, responsavel_atual_id, titulo, status, aberto_em, concluido_em, reaberta_contagem, setores(nome), locais(nome), categorias(nome), prioridades(codigo, nivel_peso, sla_referencia_horas)',
        )
        .eq('unidade_id', selectedUnidadeId);

      if (aba === 'MEUS') {
        query = query
          .eq('responsavel_atual_id', profile.id)
          .not('status', 'in', '("CONCLUIDA","CANCELADA")');
      } else if (aba === 'DISPONIVEIS') {
        query = query
          .is('responsavel_atual_id', null)
          .in('status', [
            'ABERTA',
            'EM_ANALISE',
            'AGUARDANDO_ATENDIMENTO',
            'REABERTA',
          ]);
      } else {
        query = query
          .eq('responsavel_atual_id', profile.id)
          .eq('status', 'CONCLUIDA');
      }

      const { data, error: qErr } = await query;
      if (qErr) {
        setError(qErr.message);
        return;
      }

      const mapped = (data ?? []).map((r: Record<string, unknown>) => {
        const setor = (
          Array.isArray(r.setores) ? r.setores[0] : r.setores
        ) as Record<string, unknown> | undefined;
        const local = (
          Array.isArray(r.locais) ? r.locais[0] : r.locais
        ) as Record<string, unknown> | undefined;
        const cat = (
          Array.isArray(r.categorias) ? r.categorias[0] : r.categorias
        ) as Record<string, unknown> | undefined;
        const prio = (
          Array.isArray(r.prioridades) ? r.prioridades[0] : r.prioridades
        ) as Record<string, unknown> | undefined;

        const status = r.status as RequestStatus;
        const abertoEm = String(r.aberto_em);
        const slaHoras = prio
          ? Number(prio.sla_referencia_horas ?? 0) || null
          : null;
        const prioCode = prio ? (prio.codigo as PriorityCode) : null;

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
          prioridadeCodigo: prioCode,
          solicitanteId: String(r.solicitante_id),
          responsavelAtualId:
            (r.responsavel_atual_id as string | null) ?? null,
          titulo: String(r.titulo),
          status,
          abertoEm,
          concluidoEm: (r.concluido_em as string | null) ?? null,
          slaReferenciaHoras: slaHoras,
          atrasada: isSolicitacaoAtrasada({ status, abertoEm, slaHoras }),
          reabertaContagem: Number(r.reaberta_contagem ?? 0),
          _peso: prioCode ? PRIORITY_META[prioCode].weight : 0,
        };
      });

      mapped.sort((a, b) => {
        if (aba === 'HISTORICO') {
          return (b.concluidoEm ?? b.abertoEm).localeCompare(
            a.concluidoEm ?? a.abertoEm,
          );
        }
        if (b._peso !== a._peso) return b._peso - a._peso;
        return a.abertoEm.localeCompare(b.abertoEm);
      });

      setItems(mapped);
    } finally {
      setFetching(false);
    }
  }, [profile, selectedUnidadeId, isManutencao, aba]);

  useEffect(() => {
    void loadFila();
  }, [loadFila]);

  const handleAssumir = async (id: string, iniciarExecucao: boolean) => {
    setError(null);
    setBusyId(id);
    try {
      const { error: rpcErr } = await getSupabaseBrowserClient().rpc(
        'assumir_solicitacao',
        {
          p_solicitacao_id: id,
          p_iniciar_execucao: iniciarExecucao,
        },
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setAba('MEUS');
      await loadFila();
    } finally {
      setBusyId(null);
    }
  };

  const tabCountsLabel = useMemo(
    () =>
      (
        [
          ['MEUS', 'Meus Atendimentos'],
          ['DISPONIVEIS', 'Disponíveis'],
          ['HISTORICO', 'Histórico'],
        ] as const
      ),
    [],
  );

  if (loading) {
    return (
      <AppShell title="Fila de Manutenção">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!isManutencao) {
    return (
      <AppShell title="Fila de Manutenção">
        <Card>
          <CardTitle>Acesso restrito</CardTitle>
          <CardDescription>
            Esta área é destinada à Equipe de Manutenção e Gestores.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Fila de Manutenção"
      subtitle="Atendimentos em campo priorizados por urgência e SLA"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {tabCountsLabel.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setAba(key)}
              className={`min-h-[48px] rounded-xl px-2 text-xs font-semibold transition-colors sm:text-sm ${
                aba === key
                  ? 'bg-navy text-white'
                  : 'border border-border bg-surface text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        {fetching ? (
          <Card>Carregando demandas...</Card>
        ) : items.length === 0 ? (
          <Card className="space-y-1 text-center">
            <Wrench className="mx-auto h-6 w-6 text-slate-400" />
            <CardTitle>Nenhuma demanda nesta aba</CardTitle>
            <CardDescription>
              {aba === 'MEUS'
                ? 'Veja a aba "Disponíveis" para assumir novos chamados.'
                : 'Tudo em dia por aqui.'}
            </CardDescription>
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <Card key={item.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {item.protocolo}
                      </span>
                      <StatusBadge status={item.status} />
                      {item.prioridadeCodigo && (
                        <PriorityBadge priority={item.prioridadeCodigo} />
                      )}
                      {item.atrasada && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                          <AlertTriangle className="h-3 w-3" />
                          Atrasada
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-navy">{item.titulo}</p>
                    <p className="text-xs text-slate-600">
                      {[item.setorNome, item.localNome, item.categoriaNome]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  {aba === 'DISPONIVEIS' && (
                    <Button
                      variant="primary"
                      disabled={busyId === item.id}
                      onClick={() => void handleAssumir(item.id, true)}
                      className="flex-1"
                    >
                      <Hand className="h-4 w-4" />
                      <span>
                        {busyId === item.id
                          ? 'Assumindo...'
                          : 'Assumir e Iniciar'}
                      </span>
                    </Button>
                  )}

                  <Link
                    href={`/solicitacoes/detalhe/?id=${encodeURIComponent(item.id)}`}
                    className={aba === 'DISPONIVEIS' ? '' : 'w-full'}
                  >
                    <Button variant="outline" fullWidth>
                      <span>Abrir Atendimento</span>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
