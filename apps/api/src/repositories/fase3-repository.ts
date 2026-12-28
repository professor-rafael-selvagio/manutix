import { randomUUID } from 'node:crypto';
import {
  isSolicitacaoAtrasada,
  validateStatusTransition,
  type PriorityCode,
  type RequestStatus,
  type SolicitacaoGestaoItemDto,
  type SolicitacaoResponsavelDto,
  type TecnicoUnidadeDto,
  type UserRole,
} from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../auth/guards.js';
import type { AppEnv } from '../config/env.js';
import type { InMemoryFase1Repository } from './fase1-repository.js';
import type { InMemoryFase2Repository } from './fase2-repository.js';

export interface GestaoListFilters {
  unidadeId: string;
  status?: RequestStatus;
  prioridadeId?: string;
  categoriaId?: string;
  setorId?: string;
  responsavelId?: string;
  q?: string;
  apenasAtrasadas?: boolean;
  semTriagem?: boolean;
}

export interface Fase3Repository {
  listSolicitacoesGestao(
    token: string,
    filters: GestaoListFilters,
  ): Promise<SolicitacaoGestaoItemDto[]>;

  listTecnicosUnidade(
    token: string,
    unidadeId: string,
  ): Promise<TecnicoUnidadeDto[]>;

  listResponsaveisSolicitacao(
    token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoResponsavelDto[]>;

  triarSolicitacao(
    token: string,
    actorId: string,
    actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      categoriaId?: string | null;
      prioridadeId?: string | null;
      responsavelId?: string | null;
      statusNovo?: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }>;

  transicionarSolicitacao(
    token: string,
    actorId: string,
    actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      statusNovo: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }>;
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
    message.startsWith('JUSTIFICATION_REQUIRED:')
  ) {
    return new ApiError(422, message);
  }
  return new ApiError(400, message);
}

export class SupabaseFase3Repository implements Fase3Repository {
  private readonly url: string;
  private readonly anonKey: string;

  constructor(env: AppEnv) {
    if (
      !env.SUPABASE_URL ||
      !(env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY)
    ) {
      throw new Error(
        'SUPABASE_URL e SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY são obrigatórias para SupabaseFase3Repository.',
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

  async listSolicitacoesGestao(
    token: string,
    filters: GestaoListFilters,
  ): Promise<SolicitacaoGestaoItemDto[]> {
    let query = this.getUserClient(token)
      .from('solicitacoes')
      .select(
        'id, protocolo, unidade_id, setor_id, local_id, solicitante_id, categoria_id, prioridade_id, responsavel_atual_id, titulo, status, aberto_em, concluido_em, reaberta_contagem, setores(nome), locais(nome), categorias(nome), prioridades(codigo, sla_referencia_horas), solicitante:usuarios!solicitacoes_solicitante_id_fkey(nome, sn), responsavel:usuarios!solicitacoes_responsavel_atual_id_fkey(nome)',
      )
      .eq('unidade_id', filters.unidadeId)
      .order('aberto_em', { ascending: false });

    if (filters.status) query = query.eq('status', filters.status);
    if (filters.prioridadeId)
      query = query.eq('prioridade_id', filters.prioridadeId);
    if (filters.categoriaId)
      query = query.eq('categoria_id', filters.categoriaId);
    if (filters.setorId) query = query.eq('setor_id', filters.setorId);
    if (filters.responsavelId)
      query = query.eq('responsavel_atual_id', filters.responsavelId);
    if (filters.semTriagem) query = query.eq('status', 'ABERTA');
    if (filters.q && filters.q.trim()) {
      const term = filters.q.trim();
      query = query.or(`protocolo.ilike.%${term}%,titulo.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const mapped: SolicitacaoGestaoItemDto[] = (data ?? []).map(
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
        const prio = (
          Array.isArray(r.prioridades) ? r.prioridades[0] : r.prioridades
        ) as Record<string, unknown> | undefined;
        const sol = (
          Array.isArray(r.solicitante) ? r.solicitante[0] : r.solicitante
        ) as Record<string, unknown> | undefined;
        const resp = (
          Array.isArray(r.responsavel) ? r.responsavel[0] : r.responsavel
        ) as Record<string, unknown> | undefined;

        const slaHoras = prio
          ? Number(prio.sla_referencia_horas ?? 0) || null
          : null;
        const status = r.status as RequestStatus;
        const abertoEm = String(r.aberto_em);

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
          atrasada: isSolicitacaoAtrasada({
            status,
            abertoEm,
            slaHoras,
          }),
          reabertaContagem: Number(r.reaberta_contagem ?? 0),
        };
      },
    );

    if (filters.apenasAtrasadas) {
      return mapped.filter((item) => item.atrasada);
    }
    return mapped;
  }

  async listTecnicosUnidade(
    token: string,
    unidadeId: string,
  ): Promise<TecnicoUnidadeDto[]> {
    const { data, error } = await this.getUserClient(token)
      .from('usuario_perfis_unidade')
      .select(
        'perfis!inner(codigo), usuarios!inner(id, sn, nome, email, ativo)',
      )
      .eq('unidade_id', unidadeId)
      .eq('ativo', true)
      .in('perfis.codigo', ['MANUTENCAO', 'GESTOR']);

    if (error) throw new Error(error.message);

    const map = new Map<string, TecnicoUnidadeDto>();
    for (const row of data ?? []) {
      const r = row as Record<string, unknown>;
      const u = (
        Array.isArray(r.usuarios) ? r.usuarios[0] : r.usuarios
      ) as Record<string, unknown> | undefined;
      const p = (
        Array.isArray(r.perfis) ? r.perfis[0] : r.perfis
      ) as Record<string, unknown> | undefined;
      if (!u || u.ativo !== true) continue;
      const id = String(u.id);
      const perfil = p?.codigo as UserRole;
      const existing = map.get(id);
      if (!existing || perfil === 'MANUTENCAO') {
        map.set(id, {
          id,
          sn: String(u.sn),
          nome: String(u.nome),
          email: String(u.email),
          perfil,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome),
    );
  }

  async listResponsaveisSolicitacao(
    token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoResponsavelDto[]> {
    const { data, error } = await this.getUserClient(token)
      .from('solicitacao_responsaveis')
      .select('*, tecnico:usuarios!solicitacao_responsaveis_tecnico_id_fkey(nome, sn)')
      .eq('solicitacao_id', solicitacaoId)
      .order('atribuido_em', { ascending: false });

    if (error) throw new Error(error.message);

    return (data ?? []).map((row: Record<string, unknown>) => {
      const tec = (
        Array.isArray(row.tecnico) ? row.tecnico[0] : row.tecnico
      ) as Record<string, unknown> | undefined;
      return {
        id: String(row.id),
        solicitacaoId: String(row.solicitacao_id),
        tecnicoId: String(row.tecnico_id),
        tecnicoNome: tec ? String(tec.nome ?? '') : undefined,
        tecnicoSn: tec ? String(tec.sn ?? '') : undefined,
        atribuidoPorId: String(row.atribuido_por_id),
        papel: row.papel as 'RESPONSAVEL_PRINCIPAL' | 'APOIO',
        ativo: Boolean(row.ativo),
        atribuidoEm: String(row.atribuido_em),
        encerradoEm: (row.encerrado_em as string | null) ?? null,
        motivoTroca: (row.motivo_troca as string | null) ?? null,
      };
    });
  }

  async triarSolicitacao(
    token: string,
    _actorId: string,
    _actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      categoriaId?: string | null;
      prioridadeId?: string | null;
      responsavelId?: string | null;
      statusNovo?: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }> {
    const { data, error } = await this.getUserClient(token).rpc(
      'atualizar_triagem_solicitacao',
      {
        p_solicitacao_id: solicitacaoId,
        p_categoria_id: input.categoriaId ?? null,
        p_prioridade_id: input.prioridadeId ?? null,
        p_responsavel_id: input.responsavelId ?? null,
        p_status_novo: input.statusNovo ?? null,
        p_justificativa: input.justificativa ?? null,
        p_status_esperado: input.statusEsperado ?? null,
      },
    );

    if (error) throw mapRpcError(error.message);
    const obj = (data ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id),
      status: obj.status as RequestStatus,
      reabertaContagem: Number(obj.reaberta_contagem ?? 0),
    };
  }

  async transicionarSolicitacao(
    token: string,
    _actorId: string,
    _actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      statusNovo: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }> {
    const { data, error } = await this.getUserClient(token).rpc(
      'transicionar_solicitacao',
      {
        p_solicitacao_id: solicitacaoId,
        p_status_novo: input.statusNovo,
        p_justificativa: input.justificativa ?? null,
        p_status_esperado: input.statusEsperado ?? null,
      },
    );

    if (error) throw mapRpcError(error.message);
    const obj = (data ?? {}) as Record<string, unknown>;
    return {
      id: String(obj.id),
      status: obj.status as RequestStatus,
      reabertaContagem: Number(obj.reaberta_contagem ?? 0),
    };
  }
}

// ============================================================================
// Implementação In-Memory (Testes Automatizados)
// ============================================================================

export class InMemoryFase3Repository implements Fase3Repository {
  public responsaveis: SolicitacaoResponsavelDto[] = [];

  constructor(
    private readonly repo1: InMemoryFase1Repository,
    private readonly repo2: InMemoryFase2Repository,
  ) {}

  async listSolicitacoesGestao(
    _token: string,
    filters: GestaoListFilters,
  ): Promise<SolicitacaoGestaoItemDto[]> {
    const q = filters.q?.trim().toLowerCase();
    const list = this.repo2.solicitacoes
      .filter((s) => {
        if (s.unidadeId !== filters.unidadeId) return false;
        if (filters.status && s.status !== filters.status) return false;
        if (filters.prioridadeId && s.prioridadeId !== filters.prioridadeId)
          return false;
        if (filters.categoriaId && s.categoriaId !== filters.categoriaId)
          return false;
        if (filters.setorId && s.setorId !== filters.setorId) return false;
        if (
          filters.responsavelId &&
          s.responsavelAtualId !== filters.responsavelId
        )
          return false;
        if (filters.semTriagem && s.status !== 'ABERTA') return false;
        if (
          q &&
          !s.protocolo.toLowerCase().includes(q) &&
          !s.titulo.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((s) => {
        const prio = this.repo1.prioridades.find(
          (p) => p.id === s.prioridadeId,
        );
        const solUser = this.repo1.usuarios.get(s.solicitanteId);
        const respUser = s.responsavelAtualId
          ? this.repo1.usuarios.get(s.responsavelAtualId)
          : null;
        const slaHoras = prio?.slaReferenciaHoras ?? null;

        return {
          id: s.id,
          protocolo: s.protocolo,
          unidadeId: s.unidadeId,
          setorId: s.setorId,
          setorNome: s.setorNome,
          localId: s.localId,
          localNome: s.localNome,
          categoriaId: s.categoriaId,
          categoriaNome: s.categoriaNome,
          prioridadeId: s.prioridadeId,
          prioridadeCodigo: prio?.codigo ?? s.prioridadeCodigo ?? null,
          solicitanteId: s.solicitanteId,
          solicitanteNome: solUser?.nome,
          solicitanteSn: solUser?.sn,
          responsavelAtualId: s.responsavelAtualId,
          responsavelAtualNome: respUser?.nome ?? null,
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

    return filters.apenasAtrasadas ? list.filter((i) => i.atrasada) : list;
  }

  async listTecnicosUnidade(
    _token: string,
    unidadeId: string,
  ): Promise<TecnicoUnidadeDto[]> {
    const result: TecnicoUnidadeDto[] = [];
    for (const u of this.repo1.usuarios.values()) {
      if (!u.ativo) continue;
      const v = u.vinculos.find(
        (item) =>
          item.ativo &&
          item.unidadeId === unidadeId &&
          (item.perfil === 'MANUTENCAO' || item.perfil === 'GESTOR'),
      );
      if (v) {
        result.push({
          id: u.id,
          sn: u.sn,
          nome: u.nome,
          email: u.email,
          perfil: v.perfil,
        });
      }
    }
    return result;
  }

  async listResponsaveisSolicitacao(
    _token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoResponsavelDto[]> {
    return this.responsaveis.filter((r) => r.solicitacaoId === solicitacaoId);
  }

  async triarSolicitacao(
    token: string,
    actorId: string,
    actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      categoriaId?: string | null;
      prioridadeId?: string | null;
      responsavelId?: string | null;
      statusNovo?: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }> {
    const sol = this.repo2.solicitacoes.find((s) => s.id === solicitacaoId);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    if (input.statusEsperado && sol.status !== input.statusEsperado) {
      throw new ApiError(
        409,
        'O status desta solicitação foi alterado por outro usuário.',
      );
    }

    if (input.categoriaId !== undefined) {
      sol.categoriaId = input.categoriaId;
    }
    if (input.prioridadeId !== undefined) {
      sol.prioridadeId = input.prioridadeId;
      const prio = this.repo1.prioridades.find(
        (p) => p.id === input.prioridadeId,
      );
      sol.prioridadeCodigo = prio?.codigo ?? null;
    }

    if (
      input.responsavelId &&
      input.responsavelId !== sol.responsavelAtualId
    ) {
      for (const r of this.responsaveis) {
        if (r.solicitacaoId === solicitacaoId && r.ativo) {
          r.ativo = false;
          r.encerradoEm = new Date().toISOString();
        }
      }
      const tec = this.repo1.usuarios.get(input.responsavelId);
      this.responsaveis.unshift({
        id: randomUUID(),
        solicitacaoId,
        tecnicoId: input.responsavelId,
        tecnicoNome: tec?.nome,
        tecnicoSn: tec?.sn,
        atribuidoPorId: actorId,
        papel: 'RESPONSAVEL_PRINCIPAL',
        ativo: true,
        atribuidoEm: new Date().toISOString(),
        encerradoEm: null,
        motivoTroca: null,
      });
      sol.responsavelAtualId = input.responsavelId;
    }

    if (!sol.triadoEm) sol.triadoEm = new Date().toISOString();

    if (input.statusNovo && input.statusNovo !== sol.status) {
      return this.transicionarSolicitacao(
        token,
        actorId,
        actorRoles,
        solicitacaoId,
        {
          statusNovo: input.statusNovo,
          justificativa: input.justificativa,
          statusEsperado: input.statusEsperado,
        },
      );
    }

    return {
      id: sol.id,
      status: sol.status,
      reabertaContagem: sol.reabertaContagem,
    };
  }

  async transicionarSolicitacao(
    _token: string,
    actorId: string,
    actorRoles: UserRole[],
    solicitacaoId: string,
    input: {
      statusNovo: RequestStatus;
      justificativa?: string | null;
      statusEsperado?: RequestStatus;
    },
  ): Promise<{ id: string; status: RequestStatus; reabertaContagem: number }> {
    const sol = this.repo2.solicitacoes.find((s) => s.id === solicitacaoId);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    if (input.statusEsperado && sol.status !== input.statusEsperado) {
      throw new ApiError(
        409,
        'O status desta solicitação foi alterado por outro usuário.',
      );
    }

    const check = validateStatusTransition({
      from: sol.status,
      to: input.statusNovo,
      roles: actorRoles,
      isOwner: sol.solicitanteId === actorId,
      justificativa: input.justificativa,
    });
    if (!check.ok) {
      throw new ApiError(422, check.error);
    }

    const anterior = sol.status;
    const now = new Date().toISOString();
    sol.status = input.statusNovo;
    if (input.statusNovo === 'CONCLUIDA') sol.concluidoEm = now;
    if (input.statusNovo === 'EM_EXECUCAO' && !sol.execucaoIniciadaEm) {
      sol.execucaoIniciadaEm = now;
    }
    if (input.statusNovo === 'CANCELADA') {
      sol.canceladoEm = now;
      sol.motivoCancelamento = input.justificativa ?? null;
    }
    if (input.statusNovo === 'REABERTA') {
      sol.reabertaContagem += 1;
    }

    sol.historico.push({
      id: randomUUID(),
      solicitacaoId: sol.id,
      statusAnterior: anterior,
      statusNovo: input.statusNovo,
      alteradoPorId: actorId,
      observacaoJustificativa: input.justificativa ?? null,
      criadoEm: now,
    });

    return {
      id: sol.id,
      status: sol.status,
      reabertaContagem: sol.reabertaContagem,
    };
  }
}
