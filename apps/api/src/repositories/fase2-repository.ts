import { randomUUID } from 'node:crypto';
import type {
  AnexoContexto,
  AnexoDto,
  HistoricoStatusDto,
  LocalAbertasAlertDto,
  PriorityCode,
  RequestStatus,
  SolicitacaoDetalheDto,
  SolicitacaoResumoDto,
  TipoArquivo,
} from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../config/env.js';

export interface PresignUploadResult {
  chaveStorage: string;
  signedUrl: string;
  token: string;
}

export interface Fase2Repository {
  getLocalOpenAlert(
    token: string,
    localId: string,
  ): Promise<LocalAbertasAlertDto>;

  createSolicitacao(
    token: string,
    solicitanteId: string,
    input: {
      unidadeId: string;
      setorId: string;
      localId: string;
      categoriaId?: string | null;
      titulo: string;
      descricao: string;
      complementoLocal?: string | null;
    },
  ): Promise<SolicitacaoDetalheDto>;

  listMinhasSolicitacoes(
    token: string,
    solicitanteId: string,
    filters: { status?: RequestStatus; q?: string },
  ): Promise<SolicitacaoResumoDto[]>;

  getSolicitacaoDetalhe(
    token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoDetalheDto | null>;

  countAnexosByContext(
    token: string,
    solicitacaoId: string,
    contexto: AnexoContexto,
  ): Promise<{ imagens: number; videos: number }>;

  createSignedUpload(
    token: string,
    input: {
      unidadeId: string;
      solicitacaoId: string;
      extensao: string;
    },
  ): Promise<PresignUploadResult>;

  registerAnexo(
    token: string,
    enviadoPorId: string,
    input: {
      solicitacaoId: string;
      contexto: AnexoContexto;
      tipoArquivo: TipoArquivo;
      chaveStorage: string;
      nomeOriginal: string;
      mimeType: string;
      tamanhoBytes: number;
      larguraPx?: number | null;
      alturaPx?: number | null;
      duracaoSegundos?: number | null;
    },
  ): Promise<AnexoDto>;
}

const STORAGE_BUCKET = 'solicitacoes-midia';

function mapAnexoRow(
  row: Record<string, unknown>,
  signedUrl: string | null = null,
): AnexoDto {
  return {
    id: String(row.id),
    solicitacaoId: String(row.solicitacao_id),
    enviadoPorId: String(row.enviado_por_id),
    contexto: row.contexto as AnexoContexto,
    tipoArquivo: row.tipo_arquivo as TipoArquivo,
    chaveStorage: String(row.chave_storage),
    nomeOriginal: String(row.nome_original),
    mimeType: String(row.mime_type),
    tamanhoBytes: Number(row.tamanho_bytes),
    larguraPx: (row.largura_px as number | null) ?? null,
    alturaPx: (row.altura_px as number | null) ?? null,
    duracaoSegundos: (row.duracao_segundos as number | null) ?? null,
    signedUrl,
    criadoEm: String(row.criado_em),
  };
}

function mapHistoricoRow(row: Record<string, unknown>): HistoricoStatusDto {
  const usuarioObj = (
    Array.isArray(row.usuarios) ? row.usuarios[0] : row.usuarios
  ) as Record<string, unknown> | undefined;

  return {
    id: String(row.id),
    solicitacaoId: String(row.solicitacao_id),
    statusAnterior: (row.status_anterior as RequestStatus | null) ?? null,
    statusNovo: row.status_novo as RequestStatus,
    alteradoPorId: String(row.alterado_por_id),
    alteradoPorNome: usuarioObj ? String(usuarioObj.nome ?? '') : undefined,
    observacaoJustificativa:
      (row.observacao_justificativa as string | null) ?? null,
    criadoEm: String(row.criado_em),
  };
}

export class SupabaseFase2Repository implements Fase2Repository {
  private readonly url: string;
  private readonly anonKey: string;
  private readonly serviceRoleKey?: string;

  constructor(env: AppEnv) {
    if (
      !env.SUPABASE_URL ||
      !(env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY)
    ) {
      throw new Error(
        'SUPABASE_URL e SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY são obrigatórias para SupabaseFase2Repository.',
      );
    }
    this.url = env.SUPABASE_URL;
    this.anonKey = env.SUPABASE_ANON_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY!;
    this.serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  }

  private getUserClient(token: string): SupabaseClient {
    return createClient(this.url, this.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private getStorageAdminOrUserClient(token: string): SupabaseClient {
    if (this.serviceRoleKey) {
      return createClient(this.url, this.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    return this.getUserClient(token);
  }

  async getLocalOpenAlert(
    token: string,
    localId: string,
  ): Promise<LocalAbertasAlertDto> {
    const { data, error } = await this.getUserClient(token).rpc(
      'contar_solicitacoes_abertas_local',
      { p_local_id: localId },
    );
    if (error) throw new Error(error.message);
    const result = (data ?? {}) as Record<string, unknown>;
    return {
      totalAbertas: Number(result.total_abertas ?? 0),
      categorias: Array.isArray(result.categorias)
        ? (result.categorias as string[])
        : [],
    };
  }

  async createSolicitacao(
    token: string,
    solicitanteId: string,
    input: {
      unidadeId: string;
      setorId: string;
      localId: string;
      categoriaId?: string | null;
      titulo: string;
      descricao: string;
      complementoLocal?: string | null;
    },
  ): Promise<SolicitacaoDetalheDto> {
    const db = this.getUserClient(token);

    const { data: defaultPrio } = await db
      .from('prioridades')
      .select('id')
      .eq('padrao_abertura', true)
      .eq('ativo', true)
      .maybeSingle();

    const { data: inserted, error } = await db
      .from('solicitacoes')
      .insert({
        unidade_id: input.unidadeId,
        setor_id: input.setorId,
        local_id: input.localId,
        solicitante_id: solicitanteId,
        categoria_id: input.categoriaId ?? null,
        prioridade_id: defaultPrio?.id ?? null,
        titulo: input.titulo,
        descricao: input.descricao,
        complemento_local: input.complementoLocal ?? null,
      })
      .select('id')
      .single();

    if (error || !inserted) {
      throw new Error(error?.message ?? 'Erro ao criar solicitação.');
    }

    const detail = await this.getSolicitacaoDetalhe(token, String(inserted.id));
    if (!detail) {
      throw new Error('Solicitação criada mas não encontrada na leitura.');
    }
    return detail;
  }

  async listMinhasSolicitacoes(
    token: string,
    solicitanteId: string,
    filters: { status?: RequestStatus; q?: string },
  ): Promise<SolicitacaoResumoDto[]> {
    let query = this.getUserClient(token)
      .from('solicitacoes')
      .select(
        'id, protocolo, unidade_id, setor_id, local_id, categoria_id, prioridade_id, titulo, status, aberto_em, concluido_em, setores(nome), locais(nome), categorias(nome), prioridades(codigo)',
      )
      .eq('solicitante_id', solicitanteId)
      .order('aberto_em', { ascending: false });

    if (filters.status) {
      query = query.eq('status', filters.status);
    }

    if (filters.q && filters.q.trim()) {
      const term = filters.q.trim();
      query = query.or(`protocolo.ilike.%${term}%,titulo.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data ?? []).map((row: Record<string, unknown>) => {
      const setor = (
        Array.isArray(row.setores) ? row.setores[0] : row.setores
      ) as Record<string, unknown> | undefined;
      const local = (
        Array.isArray(row.locais) ? row.locais[0] : row.locais
      ) as Record<string, unknown> | undefined;
      const cat = (
        Array.isArray(row.categorias) ? row.categorias[0] : row.categorias
      ) as Record<string, unknown> | undefined;
      const prio = (
        Array.isArray(row.prioridades) ? row.prioridades[0] : row.prioridades
      ) as Record<string, unknown> | undefined;

      return {
        id: String(row.id),
        protocolo: String(row.protocolo),
        unidadeId: String(row.unidade_id),
        setorId: String(row.setor_id),
        setorNome: setor ? String(setor.nome ?? '') : undefined,
        localId: String(row.local_id),
        localNome: local ? String(local.nome ?? '') : undefined,
        categoriaId: (row.categoria_id as string | null) ?? null,
        categoriaNome: cat ? String(cat.nome ?? '') : null,
        prioridadeId: (row.prioridade_id as string | null) ?? null,
        prioridadeCodigo: prio ? (prio.codigo as PriorityCode) : null,
        titulo: String(row.titulo),
        status: row.status as RequestStatus,
        abertoEm: String(row.aberto_em),
        concluidoEm: (row.concluido_em as string | null) ?? null,
      };
    });
  }

  async getSolicitacaoDetalhe(
    token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoDetalheDto | null> {
    const db = this.getUserClient(token);
    const { data: row, error } = await db
      .from('solicitacoes')
      .select(
        '*, setores(nome), locais(nome), categorias(nome), prioridades(codigo), solicitante:usuarios!solicitacoes_solicitante_id_fkey(nome, sn)',
      )
      .eq('id', solicitacaoId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!row) return null;

    const [{ data: anexosRows }, { data: histRows }] = await Promise.all([
      db
        .from('anexos')
        .select('*')
        .eq('solicitacao_id', solicitacaoId)
        .order('criado_em', { ascending: true }),
      db
        .from('historico_status')
        .select('*, usuarios!historico_status_alterado_por_id_fkey(nome)')
        .eq('solicitacao_id', solicitacaoId)
        .order('criado_em', { ascending: true }),
    ]);

    const storageClient = this.getStorageAdminOrUserClient(token);
    const anexos: AnexoDto[] = await Promise.all(
      (anexosRows ?? []).map(async (a: Record<string, unknown>) => {
        const chave = String(a.chave_storage);
        const { data: signed } = await storageClient.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(chave, 900);
        return mapAnexoRow(a, signed?.signedUrl ?? null);
      }),
    );

    const setor = (
      Array.isArray(row.setores) ? row.setores[0] : row.setores
    ) as Record<string, unknown> | undefined;
    const local = (
      Array.isArray(row.locais) ? row.locais[0] : row.locais
    ) as Record<string, unknown> | undefined;
    const cat = (
      Array.isArray(row.categorias) ? row.categorias[0] : row.categorias
    ) as Record<string, unknown> | undefined;
    const prio = (
      Array.isArray(row.prioridades) ? row.prioridades[0] : row.prioridades
    ) as Record<string, unknown> | undefined;
    const sol = (
      Array.isArray(row.solicitante) ? row.solicitante[0] : row.solicitante
    ) as Record<string, unknown> | undefined;

    return {
      id: String(row.id),
      protocolo: String(row.protocolo),
      unidadeId: String(row.unidade_id),
      setorId: String(row.setor_id),
      setorNome: setor ? String(setor.nome ?? '') : undefined,
      localId: String(row.local_id),
      localNome: local ? String(local.nome ?? '') : undefined,
      categoriaId: (row.categoria_id as string | null) ?? null,
      categoriaNome: cat ? String(cat.nome ?? '') : null,
      prioridadeId: (row.prioridade_id as string | null) ?? null,
      prioridadeCodigo: prio ? (prio.codigo as PriorityCode) : null,
      solicitanteId: String(row.solicitante_id),
      solicitanteNome: sol ? String(sol.nome ?? '') : undefined,
      solicitanteSn: sol ? String(sol.sn ?? '') : undefined,
      responsavelAtualId: (row.responsavel_atual_id as string | null) ?? null,
      titulo: String(row.titulo),
      descricao: String(row.descricao),
      complementoLocal: (row.complemento_local as string | null) ?? null,
      status: row.status as RequestStatus,
      abertoEm: String(row.aberto_em),
      triadoEm: (row.triado_em as string | null) ?? null,
      execucaoIniciadaEm: (row.execucao_iniciada_em as string | null) ?? null,
      concluidoEm: (row.concluido_em as string | null) ?? null,
      canceladoEm: (row.cancelado_em as string | null) ?? null,
      motivoCancelamento: (row.motivo_cancelamento as string | null) ?? null,
      reabertaContagem: Number(row.reaberta_contagem ?? 0),
      anexos,
      historico: (histRows ?? []).map((h) =>
        mapHistoricoRow(h as Record<string, unknown>),
      ),
    };
  }

  async countAnexosByContext(
    token: string,
    solicitacaoId: string,
    contexto: AnexoContexto,
  ): Promise<{ imagens: number; videos: number }> {
    const { data, error } = await this.getUserClient(token)
      .from('anexos')
      .select('tipo_arquivo')
      .eq('solicitacao_id', solicitacaoId)
      .eq('contexto', contexto);

    if (error) throw new Error(error.message);
    let imagens = 0;
    let videos = 0;
    for (const row of data ?? []) {
      if (row.tipo_arquivo === 'IMAGEM') imagens += 1;
      if (row.tipo_arquivo === 'VIDEO') videos += 1;
    }
    return { imagens, videos };
  }

  async createSignedUpload(
    token: string,
    input: { unidadeId: string; solicitacaoId: string; extensao: string },
  ): Promise<PresignUploadResult> {
    const cleanExt = input.extensao.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
    const chaveStorage = `unidades/${input.unidadeId}/solicitacoes/${input.solicitacaoId}/${randomUUID()}.${cleanExt}`;

    const { data, error } = await this.getStorageAdminOrUserClient(token)
      .storage.from(STORAGE_BUCKET)
      .createSignedUploadUrl(chaveStorage);

    if (error || !data) {
      throw new Error(error?.message ?? 'Falha ao gerar Signed Upload URL.');
    }

    return {
      chaveStorage,
      signedUrl: data.signedUrl,
      token: data.token,
    };
  }

  async registerAnexo(
    token: string,
    enviadoPorId: string,
    input: {
      solicitacaoId: string;
      contexto: AnexoContexto;
      tipoArquivo: TipoArquivo;
      chaveStorage: string;
      nomeOriginal: string;
      mimeType: string;
      tamanhoBytes: number;
      larguraPx?: number | null;
      alturaPx?: number | null;
      duracaoSegundos?: number | null;
    },
  ): Promise<AnexoDto> {
    const { data, error } = await this.getUserClient(token)
      .from('anexos')
      .insert({
        solicitacao_id: input.solicitacaoId,
        enviado_por_id: enviadoPorId,
        contexto: input.contexto,
        tipo_arquivo: input.tipoArquivo,
        chave_storage: input.chaveStorage,
        nome_original: input.nomeOriginal,
        mime_type: input.mimeType,
        tamanho_bytes: input.tamanhoBytes,
        largura_px: input.larguraPx ?? null,
        altura_px: input.alturaPx ?? null,
        duracao_segundos: input.duracaoSegundos ?? null,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Erro ao registrar anexo.');
    }
    return mapAnexoRow(data as Record<string, unknown>, null);
  }
}

// ============================================================================
// Implementação In-Memory (Testes Automatizados Anti-IDOR e Travas de Mídia)
// ============================================================================

export class InMemoryFase2Repository implements Fase2Repository {
  public solicitacoes: SolicitacaoDetalheDto[] = [];
  private protocoloSeq = 0;

  async getLocalOpenAlert(
    _token: string,
    localId: string,
  ): Promise<LocalAbertasAlertDto> {
    const abertas = this.solicitacoes.filter(
      (s) =>
        s.localId === localId &&
        s.status !== 'CONCLUIDA' &&
        s.status !== 'CANCELADA',
    );
    const categorias = Array.from(
      new Set(
        abertas
          .map((s) => s.categoriaNome)
          .filter((c): c is string => Boolean(c)),
      ),
    );
    return { totalAbertas: abertas.length, categorias };
  }

  async createSolicitacao(
    _token: string,
    solicitanteId: string,
    input: {
      unidadeId: string;
      setorId: string;
      localId: string;
      categoriaId?: string | null;
      titulo: string;
      descricao: string;
      complementoLocal?: string | null;
    },
  ): Promise<SolicitacaoDetalheDto> {
    this.protocoloSeq += 1;
    const now = new Date().toISOString();
    const id = randomUUID();
    const protocolo = `MNX-${new Date().getFullYear()}-${String(this.protocoloSeq).padStart(6, '0')}`;

    const created: SolicitacaoDetalheDto = {
      id,
      protocolo,
      unidadeId: input.unidadeId,
      setorId: input.setorId,
      localId: input.localId,
      categoriaId: input.categoriaId ?? null,
      categoriaNome: input.categoriaId ? 'Categoria' : null,
      prioridadeId: 'aaaa2222-2222-4222-8222-222222222222',
      prioridadeCodigo: 'MEDIA',
      solicitanteId,
      responsavelAtualId: null,
      titulo: input.titulo,
      descricao: input.descricao,
      complementoLocal: input.complementoLocal ?? null,
      status: 'ABERTA',
      abertoEm: now,
      triadoEm: null,
      execucaoIniciadaEm: null,
      concluidoEm: null,
      canceladoEm: null,
      motivoCancelamento: null,
      reabertaContagem: 0,
      anexos: [],
      historico: [
        {
          id: randomUUID(),
          solicitacaoId: id,
          statusAnterior: null,
          statusNovo: 'ABERTA',
          alteradoPorId: solicitanteId,
          observacaoJustificativa: 'Solicitação registrada pelo colaborador.',
          criadoEm: now,
        },
      ],
    };

    this.solicitacoes.unshift(created);
    return created;
  }

  async listMinhasSolicitacoes(
    _token: string,
    solicitanteId: string,
    filters: { status?: RequestStatus; q?: string },
  ): Promise<SolicitacaoResumoDto[]> {
    const q = filters.q?.trim().toLowerCase();
    return this.solicitacoes
      .filter((s) => {
        if (s.solicitanteId !== solicitanteId) return false;
        if (filters.status && s.status !== filters.status) return false;
        if (
          q &&
          !s.protocolo.toLowerCase().includes(q) &&
          !s.titulo.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((s) => ({
        id: s.id,
        protocolo: s.protocolo,
        unidadeId: s.unidadeId,
        setorId: s.setorId,
        localId: s.localId,
        categoriaId: s.categoriaId,
        prioridadeId: s.prioridadeId,
        prioridadeCodigo: s.prioridadeCodigo,
        titulo: s.titulo,
        status: s.status,
        abertoEm: s.abertoEm,
        concluidoEm: s.concluidoEm,
      }));
  }

  async getSolicitacaoDetalhe(
    _token: string,
    solicitacaoId: string,
  ): Promise<SolicitacaoDetalheDto | null> {
    return this.solicitacoes.find((s) => s.id === solicitacaoId) ?? null;
  }

  async countAnexosByContext(
    _token: string,
    solicitacaoId: string,
    contexto: AnexoContexto,
  ): Promise<{ imagens: number; videos: number }> {
    const sol = this.solicitacoes.find((s) => s.id === solicitacaoId);
    if (!sol) return { imagens: 0, videos: 0 };
    const list = sol.anexos.filter((a) => a.contexto === contexto);
    return {
      imagens: list.filter((a) => a.tipoArquivo === 'IMAGEM').length,
      videos: list.filter((a) => a.tipoArquivo === 'VIDEO').length,
    };
  }

  async createSignedUpload(
    _token: string,
    input: { unidadeId: string; solicitacaoId: string; extensao: string },
  ): Promise<PresignUploadResult> {
    const chaveStorage = `unidades/${input.unidadeId}/solicitacoes/${input.solicitacaoId}/${randomUUID()}.${input.extensao}`;
    return {
      chaveStorage,
      signedUrl: `https://storage.local/${chaveStorage}?token=mock`,
      token: 'mock-token',
    };
  }

  async registerAnexo(
    _token: string,
    enviadoPorId: string,
    input: {
      solicitacaoId: string;
      contexto: AnexoContexto;
      tipoArquivo: TipoArquivo;
      chaveStorage: string;
      nomeOriginal: string;
      mimeType: string;
      tamanhoBytes: number;
      larguraPx?: number | null;
      alturaPx?: number | null;
      duracaoSegundos?: number | null;
    },
  ): Promise<AnexoDto> {
    const sol = this.solicitacoes.find((s) => s.id === input.solicitacaoId);
    if (!sol) throw new Error('Solicitação não encontrada.');
    const anexo: AnexoDto = {
      id: randomUUID(),
      solicitacaoId: input.solicitacaoId,
      enviadoPorId,
      contexto: input.contexto,
      tipoArquivo: input.tipoArquivo,
      chaveStorage: input.chaveStorage,
      nomeOriginal: input.nomeOriginal,
      mimeType: input.mimeType,
      tamanhoBytes: input.tamanhoBytes,
      larguraPx: input.larguraPx ?? null,
      alturaPx: input.alturaPx ?? null,
      duracaoSegundos: input.duracaoSegundos ?? null,
      signedUrl: `https://storage.local/${input.chaveStorage}`,
      criadoEm: new Date().toISOString(),
    };
    sol.anexos.push(anexo);
    return anexo;
  }
}
