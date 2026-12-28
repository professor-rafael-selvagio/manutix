import type {
  MetricSolicitacaoInput,
  PriorityCode,
  RequestStatus,
} from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../auth/guards.js';
import type { AppEnv } from '../config/env.js';
import type { InMemoryFase1Repository } from './fase1-repository.js';
import type { InMemoryFase2Repository } from './fase2-repository.js';

export interface RelatoriosFilters {
  unidadeId: string;
  dataInicio?: string;
  dataFim?: string;
  status?: RequestStatus;
  categoriaId?: string;
  setorId?: string;
}

export interface Fase6Repository {
  listMetricSolicitacoes(
    token: string,
    filters: RelatoriosFilters,
  ): Promise<MetricSolicitacaoInput[]>;
}

interface SupabaseMetricRow {
  id: string;
  protocolo: string;
  titulo: string;
  status: RequestStatus;
  unidade_id: string;
  setor_id: string;
  local_id: string;
  categoria_id: string;
  responsavel_atual_id: string | null;
  aberto_em: string;
  primeiro_atendimento_em: string | null;
  concluido_em: string | null;
  unidades: { nome: string } | { nome: string }[] | null;
  setores: { nome: string } | { nome: string }[] | null;
  locais: { nome: string } | { nome: string }[] | null;
  categorias: { nome: string } | { nome: string }[] | null;
  prioridades:
    | {
        codigo: PriorityCode;
        nome: string;
        sla_referencia_horas: number | null;
      }
    | {
        codigo: PriorityCode;
        nome: string;
        sla_referencia_horas: number | null;
      }[]
    | null;
  solicitante:
    | { nome: string; sn: string }
    | { nome: string; sn: string }[]
    | null;
  responsavel:
    | { nome: string; sn: string }
    | { nome: string; sn: string }[]
    | null;
}

function unwrapOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export class SupabaseFase6Repository implements Fase6Repository {
  constructor(private readonly env: AppEnv) {}

  private clientForToken(token: string): SupabaseClient {
    if (!this.env.SUPABASE_URL || !this.env.SUPABASE_ANON_KEY) {
      throw new ApiError(500, 'Configuração do Supabase ausente na API.');
    }
    return createClient(this.env.SUPABASE_URL, this.env.SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
  }

  async listMetricSolicitacoes(
    token: string,
    filters: RelatoriosFilters,
  ): Promise<MetricSolicitacaoInput[]> {
    const client = this.clientForToken(token);
    let query = client
      .from('solicitacoes')
      .select(
        `
        id,
        protocolo,
        titulo,
        status,
        unidade_id,
        setor_id,
        local_id,
        categoria_id,
        responsavel_atual_id,
        aberto_em,
        primeiro_atendimento_em,
        concluido_em,
        unidades(nome),
        setores(nome),
        locais(nome),
        categorias(nome),
        prioridades(codigo, nome, sla_referencia_horas),
        solicitante:usuarios!solicitacoes_solicitante_id_fkey(nome, sn),
        responsavel:usuarios!solicitacoes_responsavel_atual_id_fkey(nome, sn)
      `,
      )
      .eq('unidade_id', filters.unidadeId)
      .order('aberto_em', { ascending: false });

    if (filters.dataInicio) {
      query = query.gte('aberto_em', filters.dataInicio);
    }
    if (filters.dataFim) {
      query = query.lte('aberto_em', filters.dataFim);
    }
    if (filters.status) {
      query = query.eq('status', filters.status);
    }
    if (filters.categoriaId) {
      query = query.eq('categoria_id', filters.categoriaId);
    }
    if (filters.setorId) {
      query = query.eq('setor_id', filters.setorId);
    }

    const { data, error } = await query;
    if (error) {
      throw new ApiError(
        500,
        `Não foi possível carregar os dados para indicadores: ${error.message}`,
      );
    }

    return ((data ?? []) as unknown as SupabaseMetricRow[]).map((row) => {
      const unidade = unwrapOne(row.unidades);
      const setor = unwrapOne(row.setores);
      const local = unwrapOne(row.locais);
      const categoria = unwrapOne(row.categorias);
      const prioridade = unwrapOne(row.prioridades);
      const solicitante = unwrapOne(row.solicitante);
      const responsavel = unwrapOne(row.responsavel);

      return {
        id: row.id,
        protocolo: row.protocolo,
        titulo: row.titulo,
        status: row.status,
        unidadeId: row.unidade_id,
        unidadeNome: unidade?.nome ?? 'Unidade',
        setorId: row.setor_id,
        setorNome: setor?.nome ?? 'Setor',
        localId: row.local_id,
        localNome: local?.nome ?? 'Local',
        categoriaId: row.categoria_id,
        categoriaNome: categoria?.nome ?? 'Categoria',
        prioridadeCodigo: prioridade?.codigo ?? null,
        prioridadeNome: prioridade?.nome ?? null,
        slaHoras: prioridade?.sla_referencia_horas ?? null,
        solicitanteNome: solicitante?.nome ?? 'Solicitante',
        solicitanteSn: solicitante?.sn ?? '-',
        responsavelId: row.responsavel_atual_id,
        responsavelNome: responsavel?.nome ?? null,
        responsavelSn: responsavel?.sn ?? null,
        abertoEm: row.aberto_em,
        primeiroAtendimentoEm: row.primeiro_atendimento_em,
        concluidoEm: row.concluido_em,
      };
    });
  }
}

export class InMemoryFase6Repository implements Fase6Repository {
  constructor(
    private readonly repo1: InMemoryFase1Repository,
    private readonly repo2: InMemoryFase2Repository,
  ) {}

  async listMetricSolicitacoes(
    _token: string,
    filters: RelatoriosFilters,
  ): Promise<MetricSolicitacaoInput[]> {
    const startMs = filters.dataInicio
      ? new Date(filters.dataInicio).getTime()
      : null;
    const endMs = filters.dataFim ? new Date(filters.dataFim).getTime() : null;

    return this.repo2.solicitacoes
      .filter((item) => {
        if (item.unidadeId !== filters.unidadeId) return false;
        const openedMs = new Date(item.abertoEm).getTime();
        if (startMs !== null && !Number.isNaN(startMs) && openedMs < startMs) {
          return false;
        }
        if (endMs !== null && !Number.isNaN(endMs) && openedMs > endMs) {
          return false;
        }
        if (filters.status && item.status !== filters.status) return false;
        if (filters.categoriaId && item.categoriaId !== filters.categoriaId) {
          return false;
        }
        if (filters.setorId && item.setorId !== filters.setorId) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.abertoEm).getTime() - new Date(a.abertoEm).getTime(),
      )
      .map((item) => {
        const unidade = this.repo1.unidades.find(
          (u) => u.id === item.unidadeId,
        );
        const setor = this.repo1.setores.find((s) => s.id === item.setorId);
        const local = this.repo1.locais.find((l) => l.id === item.localId);
        const categoria = item.categoriaId
          ? this.repo1.categorias.find((c) => c.id === item.categoriaId)
          : null;
        const prioridade = item.prioridadeId
          ? this.repo1.prioridades.find((p) => p.id === item.prioridadeId)
          : null;
        const solicitante = this.repo1.usuarios.get(item.solicitanteId);
        const responsavel = item.responsavelAtualId
          ? this.repo1.usuarios.get(item.responsavelAtualId)
          : null;
        const primeiroAtendimentoEm =
          (item as { primeiroAtendimentoEm?: string | null })
            .primeiroAtendimentoEm ?? null;

        return {
          id: item.id,
          protocolo: item.protocolo,
          titulo: item.titulo,
          status: item.status,
          unidadeId: item.unidadeId,
          unidadeNome: unidade?.nome ?? 'Unidade',
          setorId: item.setorId,
          setorNome: setor?.nome ?? 'Setor',
          localId: item.localId,
          localNome: local?.nome ?? 'Local',
          categoriaId: item.categoriaId ?? 'sem-categoria',
          categoriaNome: categoria?.nome ?? 'Sem categoria',
          prioridadeCodigo: prioridade?.codigo ?? null,
          prioridadeNome: prioridade?.nome ?? null,
          slaHoras: prioridade?.slaReferenciaHoras ?? null,
          solicitanteNome: solicitante?.nome ?? 'Solicitante',
          solicitanteSn: solicitante?.sn ?? '-',
          responsavelId: item.responsavelAtualId,
          responsavelNome: responsavel?.nome ?? null,
          responsavelSn: responsavel?.sn ?? null,
          abertoEm: item.abertoEm,
          primeiroAtendimentoEm,
          concluidoEm: item.concluidoEm,
        };
      });
  }
}
