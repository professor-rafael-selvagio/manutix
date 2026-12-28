import { randomUUID } from 'node:crypto';
import {
  isSolicitacaoAtrasada,
  PRIORITY_META,
  type MaterialSugestaoDto,
  type MaterialUnit,
  type MaterialUtilizadoDto,
  type PriorityCode,
  type RequestStatus,
  type ServicoExecutadoDto,
  type SolicitacaoGestaoItemDto,
} from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../auth/guards.js';
import type { AppEnv } from '../config/env.js';
import type { InMemoryFase1Repository } from './fase1-repository.js';
import type { InMemoryFase2Repository } from './fase2-repository.js';
import type { InMemoryFase3Repository } from './fase3-repository.js';

export type ManutencaoFilaAba = 'MEUS' | 'DISPONIVEIS' | 'HISTORICO';

export interface ConcluirInput {
  diagnosticoTecnico: string;
  solucaoAplicada: string;
  causaIdentificada?: string | null;
  tempoEfetivoMinutos?: number | null;
  observacoesFinais?: string | null;
  materiais: Array<{
    descricaoMaterial: string;
    quantidade: number;
    unidadeMedida: MaterialUnit;
    codigoInterno?: string | null;
    observacao?: string | null;
  }>;
  statusEsperado?: RequestStatus;
}

export interface Fase4Repository {
  listFilaManutencao(
    token: string,
    tecnicoId: string,
    unidadeId: string,
    aba: ManutencaoFilaAba,
  ): Promise<SolicitacaoGestaoItemDto[]>;

  assumirSolicitacao(
    token: string,
    tecnicoId: string,
    solicitacaoId: string,
    iniciarExecucao: boolean,
  ): Promise<{ id: string; status: RequestStatus; responsavelAtualId: string }>;

  concluirSolicitacao(
    token: string,
    tecnicoId: string,
    solicitacaoId: string,
    input: ConcluirInput,
  ): Promise<{
    solicitacaoId: string;
    servicoExecutadoId: string;
    status: RequestStatus;
  }>;

  listServicosSolicitacao(
    token: string,
    solicitacaoId: string,
  ): Promise<ServicoExecutadoDto[]>;

  sugerirMateriais(
    token: string,
    unidadeId: string,
    q?: string,
  ): Promise<MaterialSugestaoDto[]>;
}

function mapRpcError(message: string): ApiError {
  if (message.startsWith('CONFLICT:')) {
    return new ApiError(409, message.replace('CONFLICT:', '').trim());
  }
  if (
    message.startsWith('FORBIDDEN') ||
    message.startsWith('UNAUTHORIZED')
  ) {
    return new ApiError(403, message);
  }
  if (message.startsWith('NOT_FOUND:')) {
    return new ApiError(404, message.replace('NOT_FOUND:', '').trim());
  }
  if (
    message.startsWith('INVALID_TRANSITION:') ||
    message.startsWith('DIAGNOSTIC_REQUIRED:')
  ) {
    return new ApiError(422, message);
  }
  return new ApiError(400, message);
}

export class SupabaseFase4Repository implements Fase4Repository {
  private readonly url: string;
  private readonly anonKey: string;

  constructor(env: AppEnv) {
    if (
      !env.SUPABASE_URL ||
      !(env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY)
    ) {
      throw new Error(
        'SUPABASE_URL e SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY são obrigatórias para SupabaseFase4Repository.',
      );
    }
    this.url = env.SUPABASE_URL;
    this.anonKey = env.SUPABASE_ANON_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY!;
  }

  private getUserClient(token: string): SupabaseClient {
    return createClient(this.url, this.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async listFilaManutencao(
    token: string,
    tecnicoId: string,
    unidadeId: string,
    aba: ManutencaoFilaAba,
  ): Promise<SolicitacaoGestaoItemDto[]> {
    let query = this.getUserClient(token)
      .from('solicitacoes')
      .select(
        'id, protocolo, unidade_id, setor_id, local_id, solicitante_id, categoria_id, prioridade_id, responsavel_atual_id, titulo, status, aberto_em, concluido_em, reaberta_contagem, setores(nome), locais(nome), categorias(nome), prioridades(codigo, nivel_peso, sla_referencia_horas), solicitante:usuarios!solicitacoes_solicitante_id_fkey(nome, sn), responsavel:usuarios!solicitacoes_responsavel_atual_id_fkey(nome)',
      )
      .eq('unidade_id', unidadeId);

    if (aba === 'MEUS') {
      query = query
        .eq('responsavel_atual_id', tecnicoId)
        .not('status', 'in', '("CONCLUIDA","CANCELADA")');
    } else if (aba === 'DISPONIVEIS') {
      query = query
        .is('responsavel_atual_id', null)
        .in('status', ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_ATENDIMENTO', 'REABERTA']);
    } else {
      query = query
        .eq('responsavel_atual_id', tecnicoId)
        .eq('status', 'CONCLUIDA');
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const mapped: Array<SolicitacaoGestaoItemDto & { _peso: number }> = (
      data ?? []
    ).map((r: Record<string, unknown>) => {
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
        responsavelAtualId: (r.responsavel_atual_id as string | null) ?? null,
        responsavelAtualNome: resp ? String(resp.nome ?? '') : null,
        titulo: String(r.titulo),
        status,
        abertoEm,
        concluidoEm: (r.concluido_em as string | null) ?? null,
        slaReferenciaHoras: slaHoras,
        atrasada: isSolicitacaoAtrasada({ status, abertoEm, slaHoras }),
        reabertaContagem: Number(r.reaberta_contagem ?? 0),
        _peso: prio ? Number(prio.nivel_peso ?? 0) : 0,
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

    return mapped.map(({ _peso, ...rest }) => rest);
  }

  async assumirSolicitacao(
    token: string,
    _tecnicoId: string,
    solicitacaoId: string,
    iniciarExecucao: boolean,
  ): Promise<{ id: string; status: RequestStatus; responsavelAtualId: string }> {
    const { data, error } = await this.getUserClient(token).rpc(
      'assumir_solicitacao',
      {
        p_solicitacao_id: solicitacaoId,
        p_iniciar_execucao: iniciarExecucao,
      },
    );
    if (error) throw mapRpcError(error.message);
    const obj = (data ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id),
      status: obj.status as RequestStatus,
      responsavelAtualId: String(obj.responsavel_atual_id),
    };
  }

  async concluirSolicitacao(
    token: string,
    _tecnicoId: string,
    solicitacaoId: string,
    input: ConcluirInput,
  ): Promise<{
    solicitacaoId: string;
    servicoExecutadoId: string;
    status: RequestStatus;
  }> {
    const { data, error } = await this.getUserClient(token).rpc(
      'concluir_solicitacao',
      {
        p_solicitacao_id: solicitacaoId,
        p_diagnostico_tecnico: input.diagnosticoTecnico,
        p_solucao_aplicada: input.solucaoAplicada,
        p_causa_identificada: input.causaIdentificada ?? null,
        p_tempo_efetivo_minutos: input.tempoEfetivoMinutos ?? null,
        p_observacoes_finais: input.observacoesFinais ?? null,
        p_materiais: input.materiais,
        p_status_esperado: input.statusEsperado ?? 'EM_EXECUCAO',
      },
    );
    if (error) throw mapRpcError(error.message);
    const obj = (data ?? {}) as Record<string, unknown>;
    return {
      solicitacaoId: String(obj.solicitacao_id),
      servicoExecutadoId: String(obj.servico_executado_id),
      status: obj.status as RequestStatus,
    };
  }

  async listServicosSolicitacao(
    token: string,
    solicitacaoId: string,
  ): Promise<ServicoExecutadoDto[]> {
    const db = this.getUserClient(token);
    const [{ data: servRows, error: sErr }, { data: matRows, error: mErr }] =
      await Promise.all([
        db
          .from('servicos_executados')
          .select('*, tecnico:usuarios!servicos_executados_tecnico_id_fkey(nome, sn)')
          .eq('solicitacao_id', solicitacaoId)
          .order('criado_em', { ascending: false }),
        db
          .from('materiais_utilizados')
          .select('*')
          .eq('solicitacao_id', solicitacaoId)
          .order('criado_em', { ascending: true }),
      ]);

    if (sErr) throw new Error(sErr.message);
    if (mErr) throw new Error(mErr.message);

    const materiais: MaterialUtilizadoDto[] = (matRows ?? []).map(
      (m: Record<string, unknown>) => ({
        id: String(m.id),
        servicoExecutadoId: String(m.servico_executado_id),
        solicitacaoId: String(m.solicitacao_id),
        descricaoMaterial: String(m.descricao_material),
        quantidade: Number(m.quantidade),
        unidadeMedida: m.unidade_medida as MaterialUnit,
        codigoInterno: (m.codigo_interno as string | null) ?? null,
        observacao: (m.observacao as string | null) ?? null,
        criadoEm: String(m.criado_em),
      }),
    );

    return (servRows ?? []).map((s: Record<string, unknown>) => {
      const tec = (
        Array.isArray(s.tecnico) ? s.tecnico[0] : s.tecnico
      ) as Record<string, unknown> | undefined;
      return {
        id: String(s.id),
        solicitacaoId: String(s.solicitacao_id),
        tecnicoId: String(s.tecnico_id),
        tecnicoNome: tec ? String(tec.nome ?? '') : undefined,
        tecnicoSn: tec ? String(tec.sn ?? '') : undefined,
        diagnosticoTecnico: String(s.diagnostico_tecnico),
        solucaoAplicada: String(s.solucao_aplicada),
        causaIdentificada: (s.causa_identificada as string | null) ?? null,
        iniciadoEm: String(s.iniciado_em),
        finalizadoEm: (s.finalizado_em as string | null) ?? null,
        tempoEfetivoMinutos: (s.tempo_efetivo_minutos as number | null) ?? null,
        observacoesFinais: (s.observacoes_finais as string | null) ?? null,
        materiais: materiais.filter((m) => m.servicoExecutadoId === String(s.id)),
        criadoEm: String(s.criado_em),
      };
    });
  }

  async sugerirMateriais(
    token: string,
    unidadeId: string,
    q?: string,
  ): Promise<MaterialSugestaoDto[]> {
    const { data, error } = await this.getUserClient(token).rpc(
      'sugerir_materiais_unidade',
      {
        p_unidade_id: unidadeId,
        p_q: q ?? '',
      },
    );
    if (error) throw mapRpcError(error.message);
    return (data ?? []).map((r: Record<string, unknown>) => ({
      descricaoMaterial: String(r.descricao_material),
      unidadeMedida: r.unidade_medida as MaterialUnit,
      usos: Number(r.usos ?? 0),
    }));
  }
}

// ============================================================================
// Implementação In-Memory (Testes Automatizados)
// ============================================================================

export class InMemoryFase4Repository implements Fase4Repository {
  public servicos: ServicoExecutadoDto[] = [];

  constructor(
    private readonly repo1: InMemoryFase1Repository,
    private readonly repo2: InMemoryFase2Repository,
    private readonly repo3: InMemoryFase3Repository,
  ) {}

  async listFilaManutencao(
    _token: string,
    tecnicoId: string,
    unidadeId: string,
    aba: ManutencaoFilaAba,
  ): Promise<SolicitacaoGestaoItemDto[]> {
    const list = this.repo2.solicitacoes
      .filter((s) => {
        if (s.unidadeId !== unidadeId) return false;
        if (aba === 'MEUS') {
          return (
            s.responsavelAtualId === tecnicoId &&
            s.status !== 'CONCLUIDA' &&
            s.status !== 'CANCELADA'
          );
        }
        if (aba === 'DISPONIVEIS') {
          return (
            s.responsavelAtualId === null &&
            (s.status === 'ABERTA' ||
              s.status === 'EM_ANALISE' ||
              s.status === 'AGUARDANDO_ATENDIMENTO' ||
              s.status === 'REABERTA')
          );
        }
        return s.responsavelAtualId === tecnicoId && s.status === 'CONCLUIDA';
      })
      .map((s) => {
        const prio = this.repo1.prioridades.find(
          (p) => p.id === s.prioridadeId,
        );
        const slaHoras = prio?.slaReferenciaHoras ?? null;
        return {
          id: s.id,
          protocolo: s.protocolo,
          unidadeId: s.unidadeId,
          setorId: s.setorId,
          localId: s.localId,
          categoriaId: s.categoriaId,
          prioridadeId: s.prioridadeId,
          prioridadeCodigo: prio?.codigo ?? s.prioridadeCodigo ?? null,
          solicitanteId: s.solicitanteId,
          responsavelAtualId: s.responsavelAtualId,
          titulo: s.titulo,
          status: s.status,
          abertoEm: s.abertoEm,
          concluidoEm: s.concluidoEm,
          slaReferenciaHoras: slaHoras,
          atrasada: isSolicitacaoAtrasada({
            status: s.status,
            abertoEm: s.abertoEm,
            slaHoras,
          }),
          reabertaContagem: s.reabertaContagem,
        };
      });

    list.sort((a, b) => {
      const wa = a.prioridadeCodigo
        ? PRIORITY_META[a.prioridadeCodigo].weight
        : 0;
      const wb = b.prioridadeCodigo
        ? PRIORITY_META[b.prioridadeCodigo].weight
        : 0;
      if (wb !== wa) return wb - wa;
      return a.abertoEm.localeCompare(b.abertoEm);
    });

    return list;
  }

  async assumirSolicitacao(
    _token: string,
    tecnicoId: string,
    solicitacaoId: string,
    iniciarExecucao: boolean,
  ): Promise<{ id: string; status: RequestStatus; responsavelAtualId: string }> {
    const sol = this.repo2.solicitacoes.find((s) => s.id === solicitacaoId);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');
    if (sol.responsavelAtualId && sol.responsavelAtualId !== tecnicoId) {
      throw new ApiError(409, 'Esta solicitação já possui um responsável.');
    }

    const anterior = sol.status;
    sol.responsavelAtualId = tecnicoId;
    if (iniciarExecucao) {
      sol.status = 'EM_EXECUCAO';
      if (!sol.execucaoIniciadaEm) sol.execucaoIniciadaEm = new Date().toISOString();
    } else if (
      sol.status === 'ABERTA' ||
      sol.status === 'EM_ANALISE' ||
      sol.status === 'REABERTA'
    ) {
      sol.status = 'AGUARDANDO_ATENDIMENTO';
    }

    this.repo3.responsaveis.unshift({
      id: randomUUID(),
      solicitacaoId,
      tecnicoId,
      atribuidoPorId: tecnicoId,
      papel: 'RESPONSAVEL_PRINCIPAL',
      ativo: true,
      atribuidoEm: new Date().toISOString(),
      encerradoEm: null,
      motivoTroca: null,
    });

    sol.historico.push({
      id: randomUUID(),
      solicitacaoId,
      statusAnterior: anterior,
      statusNovo: sol.status,
      alteradoPorId: tecnicoId,
      observacaoJustificativa: iniciarExecucao
        ? 'Solicitação assumida e atendimento iniciado.'
        : 'Solicitação assumida pelo técnico.',
      criadoEm: new Date().toISOString(),
    });

    return {
      id: sol.id,
      status: sol.status,
      responsavelAtualId: tecnicoId,
    };
  }

  async concluirSolicitacao(
    token: string,
    tecnicoId: string,
    solicitacaoId: string,
    input: ConcluirInput,
  ): Promise<{
    solicitacaoId: string;
    servicoExecutadoId: string;
    status: RequestStatus;
  }> {
    const sol = this.repo2.solicitacoes.find((s) => s.id === solicitacaoId);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');
    if (sol.status !== 'EM_EXECUCAO') {
      throw new ApiError(
        422,
        'A solicitação precisa estar Em Execução para ser concluída.',
      );
    }

    const now = new Date().toISOString();
    const servicoId = randomUUID();
    const tec = this.repo1.usuarios.get(tecnicoId);

    const materiais: MaterialUtilizadoDto[] = input.materiais.map((m) => ({
      id: randomUUID(),
      servicoExecutadoId: servicoId,
      solicitacaoId,
      descricaoMaterial: m.descricaoMaterial,
      quantidade: m.quantidade,
      unidadeMedida: m.unidadeMedida,
      codigoInterno: m.codigoInterno ?? null,
      observacao: m.observacao ?? null,
      criadoEm: now,
    }));

    this.servicos.unshift({
      id: servicoId,
      solicitacaoId,
      tecnicoId,
      tecnicoNome: tec?.nome,
      tecnicoSn: tec?.sn,
      diagnosticoTecnico: input.diagnosticoTecnico,
      solucaoAplicada: input.solucaoAplicada,
      causaIdentificada: input.causaIdentificada ?? null,
      iniciadoEm: sol.execucaoIniciadaEm ?? now,
      finalizadoEm: now,
      tempoEfetivoMinutos: input.tempoEfetivoMinutos ?? null,
      observacoesFinais: input.observacoesFinais ?? null,
      materiais,
      criadoEm: now,
    });

    await this.repo3.transicionarSolicitacao(
      token,
      tecnicoId,
      ['MANUTENCAO'],
      solicitacaoId,
      {
        statusNovo: 'CONCLUIDA',
        justificativa: 'Serviço finalizado e documentado.',
        statusEsperado: sol.status,
      },
    );

    return {
      solicitacaoId,
      servicoExecutadoId: servicoId,
      status: 'CONCLUIDA',
    };
  }

  async listServicosSolicitacao(
    _token: string,
    solicitacaoId: string,
  ): Promise<ServicoExecutadoDto[]> {
    return this.servicos.filter((s) => s.solicitacaoId === solicitacaoId);
  }

  async sugerirMateriais(
    _token: string,
    unidadeId: string,
    q?: string,
  ): Promise<MaterialSugestaoDto[]> {
    const counts = new Map<string, MaterialSugestaoDto>();
    const filterQ = q?.trim().toLowerCase();

    for (const s of this.servicos) {
      const sol = this.repo2.solicitacoes.find(
        (item) => item.id === s.solicitacaoId,
      );
      if (!sol || sol.unidadeId !== unidadeId) continue;

      for (const m of s.materiais) {
        if (filterQ && !m.descricaoMaterial.toLowerCase().includes(filterQ)) {
          continue;
        }
        const key = `${m.descricaoMaterial}::${m.unidadeMedida}`;
        const existing = counts.get(key);
        if (existing) {
          existing.usos += 1;
        } else {
          counts.set(key, {
            descricaoMaterial: m.descricaoMaterial,
            unidadeMedida: m.unidadeMedida,
            usos: 1,
          });
        }
      }
    }

    return Array.from(counts.values()).sort((a, b) => b.usos - a.usos);
  }
}
