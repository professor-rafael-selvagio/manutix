'use client';

import {
  generateSolicitacoesCsv,
  REQUEST_STATUS_META,
  REQUEST_STATUSES,
  type CategoriaDto,
  type MetricSolicitacaoInput,
  type RequestStatus,
  type SetorDto,
} from '@manutix/shared';
import { BarChart3, Download, Filter } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';
import { fetchMetricSolicitacoes } from '@/lib/metrics-client';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function GestaoRelatoriosPage() {
  const { isGestor, selectedUnidadeId, loading } = useAuth();
  const [items, setItems] = useState<MetricSolicitacaoInput[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDto[]>([]);
  const [setores, setSetores] = useState<SetorDto[]>([]);

  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterCat, setFilterCat] = useState<string>('');
  const [filterSetor, setFilterSetor] = useState<string>('');

  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedUnidadeId || !isGestor) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const [rows, catRes, setRes] = await Promise.all([
        fetchMetricSolicitacoes({
          unidadeId: selectedUnidadeId,
          dataInicio: dataInicio
            ? new Date(`${dataInicio}T00:00:00.000Z`).toISOString()
            : undefined,
          dataFim: dataFim
            ? new Date(`${dataFim}T23:59:59.999Z`).toISOString()
            : undefined,
        }),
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
      ]);

      setItems(rows);
      setCategorias(
        (catRes.data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: (r.unidade_id as string | null) ?? null,
          nome: String(r.nome),
          descricao: (r.descricao as string | null) ?? null,
          corHex: String(r.cor_hex ?? '#2563EB'),
          icone: (r.icone as string | null) ?? null,
          slaAtendimentoHoras:
            (r.sla_atendimento_horas as number | null) ?? null,
          slaResolucaoHoras: (r.sla_resolucao_horas as number | null) ?? null,
          ativo: Boolean(r.ativo),
        })),
      );
      setSetores(
        (setRes.data ?? []).map((r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: String(r.unidade_id),
          nome: String(r.nome),
          sigla: (r.sigla as string | null) ?? null,
          descricao: (r.descricao as string | null) ?? null,
          ativo: Boolean(r.ativo),
        })),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar relatórios.',
      );
    } finally {
      setFetching(false);
    }
  }, [selectedUnidadeId, isGestor, dataInicio, dataFim]);

  useEffect(() => {
    if (!loading) {
      void loadData();
    }
  }, [loading, loadData]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filterStatus && item.status !== filterStatus) return false;
      if (filterCat && item.categoriaId !== filterCat) return false;
      if (filterSetor && item.setorId !== filterSetor) return false;
      return true;
    });
  }, [items, filterStatus, filterCat, filterSetor]);

  const handleExportCsv = () => {
    const csv = generateSolicitacoesCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `manutix-relatorio-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  if (!loading && !isGestor) {
    return (
      <AppShell title="Relatórios & Exportação">
        <Card className="mx-auto max-w-xl space-y-2 p-6 text-center">
          <CardTitle>Acesso restrito ao Gestor</CardTitle>
          <CardDescription>
            Apenas usuários com perfil Gestor de Manutenção podem gerar e
            exportar relatórios da unidade.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Relatórios & Exportação"
      subtitle="Filtre demandas por período, status, categoria ou setor e exporte para CSV (Excel)"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link href="/gestao/dashboard/">
            <Button variant="outline">
              <BarChart3 className="h-4 w-4 text-action" />
              <span>Dashboard</span>
            </Button>
          </Link>
          <Button
            onClick={handleExportCsv}
            disabled={fetching || filtered.length === 0}
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV ({filtered.length})</span>
          </Button>
        </div>
        {error && (
          <Card className="border-danger/40 bg-danger/5 p-4 text-sm text-danger">
            {error}
          </Card>
        )}

        <Card className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            <Filter className="h-3.5 w-3.5" />
            <span>Filtros do Relatório</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-xs font-medium text-ink-muted">
              <span>Data início</span>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-ink-muted">
              <span>Data fim</span>
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-ink-muted">
              <span>Status</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">Todos</option>
                {REQUEST_STATUSES.map((st: RequestStatus) => (
                  <option key={st} value={st}>
                    {REQUEST_STATUS_META[st].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-ink-muted">
              <span>Categoria</span>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">Todas</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-ink-muted">
              <span>Setor</span>
              <select
                value={filterSetor}
                onChange={(e) => setFilterSetor(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
              >
                <option value="">Todos</option>
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-muted/60 text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Protocolo</th>
                  <th className="px-4 py-3 font-medium">Título</th>
                  <th className="px-4 py-3 font-medium">Setor / Local</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Prioridade</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Responsável</th>
                  <th className="px-4 py-3 font-medium">Aberto em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {fetching ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-ink-muted"
                    >
                      Carregando registros...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-ink-muted"
                    >
                      Nenhuma solicitação encontrada para os filtros
                      selecionados.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-surface-muted/30">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-action">
                        <Link href={`/solicitacoes/detalhe/?id=${item.id}`}>
                          {item.protocolo}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {item.titulo}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        <div>{item.setorNome}</div>
                        <div>{item.localNome}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink">
                        {item.categoriaNome}
                      </td>
                      <td className="px-4 py-3">
                        {item.prioridadeCodigo ? (
                          <PriorityBadge priority={item.prioridadeCodigo} />
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        {item.responsavelNome ?? 'Não atribuído'}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">
                        {new Date(item.abertoEm).toLocaleDateString('pt-BR')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
