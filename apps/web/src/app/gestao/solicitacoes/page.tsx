'use client';

import {
  isSolicitacaoAtrasada,
  REQUEST_STATUS_META,
  REQUEST_STATUSES,
  type CategoriaDto,
  type PriorityCode,
  type PrioridadeDto,
  type RequestStatus,
  type SetorDto,
  type SolicitacaoGestaoItemDto,
  type TecnicoUnidadeDto,
} from '@manutix/shared';
import {
  AlertTriangle,
  Columns3,
  ExternalLink,
  Search,
  Table2,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

const KANBAN_COLUMNS: RequestStatus[] = [
  'ABERTA',
  'EM_ANALISE',
  'AGUARDANDO_ATENDIMENTO',
  'EM_EXECUCAO',
  'AGUARDANDO_MATERIAL',
  'REABERTA',
  'CONCLUIDA',
];

export default function GestaoSolicitacoesPage() {
  const { isGestor, selectedUnidadeId, loading } = useAuth();
  const [items, setItems] = useState<SolicitacaoGestaoItemDto[]>([]);
  const [prioridades, setPrioridades] = useState<PrioridadeDto[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDto[]>([]);
  const [setores, setSetores] = useState<SetorDto[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoUnidadeDto[]>([]);

  const [viewMode, setViewMode] = useState<'TABLE' | 'KANBAN'>('TABLE');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterPrio, setFilterPrio] = useState<string>('');
  const [filterCat, setFilterCat] = useState<string>('');
  const [filterSetor, setFilterSetor] = useState<string>('');
  const [filterResp, setFilterResp] = useState<string>('');
  const [onlyDelayed, setOnlyDelayed] = useState(false);
  const [onlyUntriaged, setOnlyUntriaged] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);

  const loadAll = useCallback(async () => {
    if (!selectedUnidadeId || !isGestor) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const [sRes, pRes, cRes, setRes, tecRes] = await Promise.all([
        supabase
          .from('solicitacoes')
          .select(
            'id, protocolo, unidade_id, setor_id, local_id, solicitante_id, categoria_id, prioridade_id, responsavel_atual_id, titulo, status, aberto_em, concluido_em, reaberta_contagem, setores(nome), locais(nome), categorias(nome), prioridades(codigo, sla_referencia_horas), solicitante:usuarios!solicitacoes_solicitante_id_fkey(nome, sn), responsavel:usuarios!solicitacoes_responsavel_atual_id_fkey(nome)',
          )
          .eq('unidade_id', selectedUnidadeId)
          .order('aberto_em', { ascending: false }),
        supabase.from('prioridades').select('*').order('nivel_peso'),
        supabase
          .from('categorias')
          .select('*')
          .eq('ativo', true)
          .or(`unidade_id.is.null,unidade_id.eq.${selectedUnidadeId}`)
          .order('nome'),
        supabase
          .from('setores')
          .select('*')
          .eq('unidade_id', selectedUnidadeId)
          .order('nome'),
        supabase
          .from('usuario_perfis_unidade')
          .select('perfis!inner(codigo), usuarios!inner(id, sn, nome, email, ativo)')
          .eq('unidade_id', selectedUnidadeId)
          .eq('ativo', true)
          .in('perfis.codigo', ['MANUTENCAO', 'GESTOR']),
      ]);

      if (sRes.error) {
        setError(sRes.error.message);
        return;
      }

      setPrioridades(
        (pRes.data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          codigo: r.codigo as PriorityCode,
          nome: String(r.nome),
          nivelPeso: Number(r.nivel_peso),
          corHex: String(r.cor_hex),
          slaReferenciaHoras: Number(r.sla_referencia_horas),
          padraoAbertura: Boolean(r.padrao_abertura),
          ativo: Boolean(r.ativo),
        })),
      );

      setCategorias(
        (cRes.data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: (r.unidade_id as string | null) ?? null,
          nome: String(r.nome),
          descricao: null,
          icone: null,
          corHex: String(r.cor_hex ?? '#2563EB'),
          slaAtendimentoHoras: null,
          slaResolucaoHoras: null,
          ativo: Boolean(r.ativo),
        })),
      );

      setSetores(
        (setRes.data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: String(r.unidade_id),
          nome: String(r.nome),
          sigla: (r.sigla as string | null) ?? null,
          descricao: null,
          ativo: Boolean(r.ativo),
        })),
      );

      const tecMap = new Map<string, TecnicoUnidadeDto>();
      for (const row of tecRes.data ?? []) {
        const r = row as Record<string, unknown>;
        const u = (
          Array.isArray(r.usuarios) ? r.usuarios[0] : r.usuarios
        ) as Record<string, unknown> | undefined;
        const p = (
          Array.isArray(r.perfis) ? r.perfis[0] : r.perfis
        ) as Record<string, unknown> | undefined;
        if (!u || u.ativo !== true) continue;
        tecMap.set(String(u.id), {
          id: String(u.id),
          sn: String(u.sn),
          nome: String(u.nome),
          email: String(u.email),
          perfil: (p?.codigo as 'MANUTENCAO' | 'GESTOR') ?? 'MANUTENCAO',
        });
      }
      setTecnicos(Array.from(tecMap.values()));

      setItems(
        (sRes.data ?? []).map((r: Record<string, unknown>) => {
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
          const sol = (
            Array.isArray(r.solicitante) ? r.solicitante[0] : r.solicitante
          ) as Record<string, unknown> | undefined;
          const resp = (
            Array.isArray(r.responsavel) ? r.responsavel[0] : r.responsavel
          ) as Record<string, unknown> | undefined;

          const status = r.status as RequestStatus;
          const abertoEm = String(r.aberto_em);
          const slaHoras = prio
            ? Number(prio.sla_referencia_horas ?? 0) || null
            : null;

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
            prioridadeCodigo: prio ? (prio.codigo as PriorityCode) : null,
            solicitanteId: String(r.solicitante_id),
            solicitanteNome: sol ? String(sol.nome ?? '') : undefined,
            solicitanteSn: sol ? String(sol.sn ?? '') : undefined,
            responsavelAtualId:
              (r.responsavel_atual_id as string | null) ?? null,
            responsavelAtualNome: resp ? String(resp.nome ?? '') : null,
            titulo: String(r.titulo),
            status,
            abertoEm,
            concluidoEm: (r.concluido_em as string | null) ?? null,
            slaReferenciaHoras: slaHoras,
            atrasada: isSolicitacaoAtrasada({ status, abertoEm, slaHoras }),
            reabertaContagem: Number(r.reaberta_contagem ?? 0),
          };
        }),
      );
    } finally {
      setFetching(false);
    }
  }, [selectedUnidadeId, isGestor]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterStatus && item.status !== filterStatus) return false;
      if (filterPrio && item.prioridadeId !== filterPrio) return false;
      if (filterCat && item.categoriaId !== filterCat) return false;
      if (filterSetor && item.setorId !== filterSetor) return false;
      if (filterResp && item.responsavelAtualId !== filterResp) return false;
      if (onlyDelayed && !item.atrasada) return false;
      if (onlyUntriaged && item.status !== 'ABERTA') return false;
      if (!q) return true;
      return (
        item.protocolo.toLowerCase().includes(q) ||
        item.titulo.toLowerCase().includes(q) ||
        (item.solicitanteNome ?? '').toLowerCase().includes(q) ||
        (item.localNome ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    items,
    search,
    filterStatus,
    filterPrio,
    filterCat,
    filterSetor,
    filterResp,
    onlyDelayed,
    onlyUntriaged,
  ]);

  const handleQuickTriagem = async (
    item: SolicitacaoGestaoItemDto,
    patch: { prioridadeId?: string; responsavelId?: string },
  ) => {
    setError(null);
    const shouldAdvance =
      item.status === 'ABERTA' && Boolean(patch.responsavelId);

    const { error: rpcErr } = await getSupabaseBrowserClient().rpc(
      'atualizar_triagem_solicitacao',
      {
        p_solicitacao_id: item.id,
        p_prioridade_id: patch.prioridadeId ?? null,
        p_responsavel_id: patch.responsavelId ?? null,
        p_status_novo: shouldAdvance ? 'AGUARDANDO_ATENDIMENTO' : null,
        p_status_esperado: item.status,
      },
    );

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    await loadAll();
  };

  if (loading) {
    return (
      <AppShell title="Central de Solicitações">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!isGestor) {
    return (
      <AppShell title="Central de Solicitações">
        <Card>
          <CardTitle>Acesso restrito</CardTitle>
          <CardDescription>
            Esta central é exclusiva do perfil Gestor de Manutenção.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Central de Solicitações"
      subtitle="Triagem, priorização, distribuição e acompanhamento em tempo real"
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        {/* Filtros e Alternância Tabela / Kanban */}
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-border bg-canvas px-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar protocolo, título, solicitante ou local..."
                className="min-h-[42px] flex-1 bg-transparent text-sm outline-none"
              />
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
                  viewMode === 'TABLE'
                    ? 'bg-navy text-white'
                    : 'border border-border bg-surface text-slate-700'
                }`}
              >
                <Table2 className="h-4 w-4" />
                <span>Tabela</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('KANBAN')}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
                  viewMode === 'KANBAN'
                    ? 'bg-navy text-white'
                    : 'border border-border bg-surface text-slate-700'
                }`}
              >
                <Columns3 className="h-4 w-4" />
                <span>Kanban</span>
              </button>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-5">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Todos os Status</option>
              {REQUEST_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {REQUEST_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <select
              value={filterPrio}
              onChange={(e) => setFilterPrio(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Todas Prioridades</option>
              {prioridades.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>

            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Todas Categorias</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>

            <select
              value={filterSetor}
              onChange={(e) => setFilterSetor(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Todos Setores</option>
              {setores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>

            <select
              value={filterResp}
              onChange={(e) => setFilterResp(e.target.value)}
              className="min-h-[40px] rounded-xl border border-border bg-surface px-2.5 text-xs"
            >
              <option value="">Todos Responsáveis</option>
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-slate-700">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={onlyUntriaged}
                onChange={(e) => setOnlyUntriaged(e.target.checked)}
              />
              <span>Apenas sem triagem (Abertas)</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={onlyDelayed}
                onChange={(e) => setOnlyDelayed(e.target.checked)}
              />
              <span>Apenas atrasadas no SLA</span>
            </label>
          </div>
        </Card>

        {fetching ? (
          <Card>Carregando central de solicitações...</Card>
        ) : filtered.length === 0 ? (
          <Card>
            <CardTitle>Nenhuma solicitação encontrada</CardTitle>
            <CardDescription>
              Ajuste os filtros acima para visualizar outros chamados.
            </CardDescription>
          </Card>
        ) : viewMode === 'TABLE' ? (
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-canvas text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Protocolo / Título</th>
                  <th className="px-4 py-3">Local</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Prioridade</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3 text-right">Abrir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-600">
                          {item.protocolo}
                        </span>
                        {item.atrasada && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                            <AlertTriangle className="h-3 w-3" />
                            Atrasada
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-navy">{item.titulo}</p>
                      <p className="text-xs text-slate-500">
                        {item.solicitanteNome} (SN {item.solicitanteSn})
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <p className="font-medium">{item.localNome}</p>
                      <p className="text-slate-500">{item.setorNome}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Prioridade de ${item.protocolo}`}
                        value={item.prioridadeId ?? ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            void handleQuickTriagem(item, {
                              prioridadeId: e.target.value,
                            });
                          }
                        }}
                        className="min-h-[36px] rounded-lg border border-border bg-surface px-2 text-xs font-semibold"
                      >
                        <option value="">Definir...</option>
                        {prioridades.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nome}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Responsável de ${item.protocolo}`}
                        value={item.responsavelAtualId ?? ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            void handleQuickTriagem(item, {
                              responsavelId: e.target.value,
                            });
                          }
                        }}
                        className="min-h-[36px] rounded-lg border border-border bg-surface px-2 text-xs"
                      >
                        <option value="">Não atribuído</option>
                        {tecnicos.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nome}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/solicitacoes/detalhe/?id=${encodeURIComponent(item.id)}`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold text-action hover:bg-slate-50"
                      >
                        <span>Detalhe</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-3">
            {KANBAN_COLUMNS.map((colStatus) => {
              const colItems = filtered.filter((i) => i.status === colStatus);
              return (
                <div
                  key={colStatus}
                  className="w-72 shrink-0 space-y-2.5 rounded-2xl border border-border bg-surface p-3"
                >
                  <div className="flex items-center justify-between">
                    <StatusBadge status={colStatus} />
                    <span className="font-mono text-xs font-bold text-slate-500">
                      {colItems.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {colItems.map((item) => (
                      <Link
                        key={item.id}
                        href={`/solicitacoes/detalhe/?id=${encodeURIComponent(item.id)}`}
                        className="block rounded-xl border border-border bg-canvas p-3 hover:border-action/50"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            {item.protocolo}
                          </span>
                          {item.prioridadeCodigo && (
                            <PriorityBadge priority={item.prioridadeCodigo} />
                          )}
                        </div>
                        <p className="mt-1 text-xs font-bold text-navy">
                          {item.titulo}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600">
                          {item.localNome}
                        </p>
                        {item.responsavelAtualNome && (
                          <p className="mt-1 text-[11px] font-medium text-indigo-700">
                            Técnico: {item.responsavelAtualNome}
                          </p>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
