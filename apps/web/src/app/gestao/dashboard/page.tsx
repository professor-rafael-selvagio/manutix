'use client';

import {
  computeDashboardIndicadores,
  type DashboardIndicadoresDto,
} from '@manutix/shared';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Repeat,
  Timer,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { fetchMetricSolicitacoes } from '@/lib/metrics-client';

type PeriodFilter = '30d' | '90d' | 'ALL';

function formatHours(value: number | null): string {
  if (value === null) return '—';
  if (value < 1) return `${Math.round(value * 60)} min`;
  return `${value.toFixed(1).replace('.', ',')} h`;
}

export default function GestaoDashboardPage() {
  const { isGestor, selectedUnidadeId, loading } = useAuth();
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [indicadores, setIndicadores] = useState<DashboardIndicadoresDto | null>(
    null,
  );
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const dataInicioIso = useMemo(() => {
    if (period === 'ALL') return undefined;
    const days = period === '30d' ? 30 : 90;
    return new Date(Date.now() - days * 86_400_000).toISOString();
  }, [period]);

  const loadDashboard = useCallback(async () => {
    if (!selectedUnidadeId || !isGestor) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const items = await fetchMetricSolicitacoes({
        unidadeId: selectedUnidadeId,
        dataInicio: dataInicioIso,
      });
      setIndicadores(computeDashboardIndicadores(items));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar indicadores gerenciais.',
      );
    } finally {
      setFetching(false);
    }
  }, [selectedUnidadeId, isGestor, dataInicioIso]);

  useEffect(() => {
    if (!loading) {
      void loadDashboard();
    }
  }, [loading, loadDashboard]);

  if (!loading && !isGestor) {
    return (
      <AppShell title="Dashboard Gerencial">
        <Card className="mx-auto max-w-xl space-y-2 p-6 text-center">
          <CardTitle>Acesso restrito ao Gestor</CardTitle>
          <CardDescription>
            Apenas usuários com perfil Gestor de Manutenção podem visualizar os
            indicadores da unidade.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  const maxCatTotal = Math.max(
    1,
    ...(indicadores?.demandasPorCategoria.map((c) => c.total) ?? [1]),
  );
  const maxSetorTotal = Math.max(
    1,
    ...(indicadores?.demandasPorSetor.map((s) => s.total) ?? [1]),
  );
  const maxPrioTotal = Math.max(
    1,
    ...(indicadores?.solicitacoesPorPrioridade.map((p) => p.total) ?? [1]),
  );

  return (
    <AppShell
      title="Dashboard Gerencial"
      subtitle="Indicadores operacionais (11 KPIs), SLA e recorrências da unidade"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="inline-flex rounded-lg border border-border-subtle bg-surface p-0.5">
            {(
              [
                { id: '30d', label: '30 dias' },
                { id: '90d', label: '90 dias' },
                { id: 'ALL', label: 'Tudo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  period === opt.id
                    ? 'bg-action text-white'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Link href="/gestao/relatorios/">
            <Button variant="outline">
              <FileSpreadsheet className="h-4 w-4 text-action" />
              <span>Exportar CSV</span>
            </Button>
          </Link>
        </div>
        {error && (
          <Card className="border-danger/40 bg-danger/5 p-4 text-sm text-danger">
            {error}
          </Card>
        )}

        {fetching && !indicadores ? (
          <Card className="p-8 text-center text-sm text-ink-muted">
            Calculando indicadores da unidade...
          </Card>
        ) : indicadores ? (
          <>
            {/* KPIs 1 a 6 */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="space-y-1 p-4">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Total de Solicitações</span>
                  <BarChart3 className="h-4 w-4 text-action" />
                </div>
                <p className="text-2xl font-bold text-ink">
                  {indicadores.totalSolicitacoes}
                </p>
                <p className="text-xs text-ink-muted">
                  {indicadores.solicitacoesAbertas} em aberto ·{' '}
                  {indicadores.solicitacoesEmExecucao} em execução
                </p>
              </Card>

              <Card className="space-y-1 p-4">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Concluídas</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-ink">
                  {indicadores.solicitacoesConcluidas}
                </p>
                <p className="text-xs text-ink-muted">
                  {indicadores.totalSolicitacoes > 0
                    ? `${Math.round(
                        (indicadores.solicitacoesConcluidas /
                          indicadores.totalSolicitacoes) *
                          100,
                      )}% de resolução`
                    : 'Sem demandas no período'}
                </p>
              </Card>

              <Card className="space-y-1 p-4">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Tempo Médio de Atendimento</span>
                  <Timer className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="text-2xl font-bold text-ink">
                  {formatHours(indicadores.tempoMedioAtendimentoHoras)}
                </p>
                <p className="text-xs text-ink-muted">
                  Da abertura até o 1º atendimento
                </p>
              </Card>

              <Card className="space-y-1 p-4">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Tempo Médio de Resolução</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <p className="text-2xl font-bold text-ink">
                  {formatHours(indicadores.tempoMedioResolucaoHoras)}
                </p>
                <p className="text-xs text-ink-muted">
                  {indicadores.solicitacoesAtrasadas > 0 ? (
                    <span className="font-medium text-danger">
                      {indicadores.solicitacoesAtrasadas} atrasada(s) no SLA
                    </span>
                  ) : (
                    'Nenhuma demanda atrasada'
                  )}
                </p>
              </Card>
            </section>

            {/* KPIs 7, 8 e 10 */}
            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="space-y-4 p-5">
                <div>
                  <CardTitle className="text-base">
                    Demandas por Categoria
                  </CardTitle>
                  <CardDescription>
                    Distribuição por especialidade de manutenção
                  </CardDescription>
                </div>
                {indicadores.demandasPorCategoria.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Sem dados no período selecionado.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {indicadores.demandasPorCategoria.map((cat) => (
                      <div key={cat.categoriaId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-ink">
                            {cat.categoriaNome}
                          </span>
                          <span className="text-ink-muted">
                            {cat.total} ({cat.concluidas} concl.)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-action"
                            style={{
                              width: `${Math.round((cat.total / maxCatTotal) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <div>
                  <CardTitle className="text-base">
                    Demandas por Setor
                  </CardTitle>
                  <CardDescription>
                    Concentração por área da unidade
                  </CardDescription>
                </div>
                {indicadores.demandasPorSetor.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Sem dados no período selecionado.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {indicadores.demandasPorSetor.map((setor) => (
                      <div key={setor.setorId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-ink">
                            {setor.setorNome}
                          </span>
                          <span className="text-ink-muted">
                            {setor.total} ({setor.abertas} abertas)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{
                              width: `${Math.round((setor.total / maxSetorTotal) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <div>
                  <CardTitle className="text-base">
                    Solicitações por Prioridade
                  </CardTitle>
                  <CardDescription>
                    Volume e violações de SLA por criticidade
                  </CardDescription>
                </div>
                <div className="space-y-3">
                  {indicadores.solicitacoesPorPrioridade.map((prio) => (
                    <div key={prio.codigo} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-ink">
                          {prio.nome}
                        </span>
                        <span className="text-ink-muted">
                          {prio.total}
                          {prio.atrasadas > 0 && (
                            <span className="ml-1.5 font-semibold text-danger">
                              ({prio.atrasadas} atrasadas)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            prio.codigo === 'URGENTE'
                              ? 'bg-red-500'
                              : prio.codigo === 'ALTA'
                                ? 'bg-amber-500'
                                : 'bg-slate-500'
                          }`}
                          style={{
                            width: `${Math.round((prio.total / maxPrioTotal) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </section>

            {/* KPI 9 e KPI 11 */}
            <section className="grid gap-4 lg:grid-cols-2">
              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">
                      Produtividade por Funcionário
                    </CardTitle>
                    <CardDescription>
                      Ranking de atendimentos concluídos e em andamento
                    </CardDescription>
                  </div>
                  <Wrench className="h-4 w-4 text-ink-muted" />
                </div>
                {indicadores.produtividadePorFuncionario.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Nenhuma solicitação atribuída a técnicos neste período.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-border-subtle text-xs text-ink-muted">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Técnico</th>
                          <th className="py-2 px-3 font-medium">Concluídas</th>
                          <th className="py-2 px-3 font-medium">Em andamento</th>
                          <th className="py-2 pl-3 font-medium">Tempo médio</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {indicadores.produtividadePorFuncionario.map((func) => (
                          <tr key={func.usuarioId}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-ink">
                                {func.nome}
                              </div>
                              <div className="text-xs text-ink-muted">
                                SN {func.sn}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-emerald-700">
                              {func.concluidas}
                            </td>
                            <td className="py-2.5 px-3 text-ink-muted">
                              {func.emAndamento}
                            </td>
                            <td className="py-2.5 pl-3 text-ink-muted">
                              {formatHours(func.tempoMedioResolucaoHoras)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">
                      Alertas de Recorrência
                    </CardTitle>
                    <CardDescription>
                      Locais com 2+ ocorrências na mesma categoria
                    </CardDescription>
                  </div>
                  <Repeat className="h-4 w-4 text-amber-600" />
                </div>
                {indicadores.solicitacoesRecorrentes.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Nenhuma recorrência detectada no período selecionado.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {indicadores.solicitacoesRecorrentes.map((rec) => (
                      <div
                        key={`${rec.localId}-${rec.categoriaId}`}
                        className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                            <span>{rec.localNome}</span>
                          </div>
                          <p className="text-xs text-ink-muted">
                            {rec.setorNome} · {rec.categoriaNome}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                            {rec.total} ocorrências
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
