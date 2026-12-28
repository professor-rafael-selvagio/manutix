import { randomUUID } from 'node:crypto';
import type {
  CategoriaDto,
  LocalDto,
  PriorityCode,
  PrioridadeDto,
  PublicUnidadeDto,
  SetorDto,
  UnidadeDto,
  UserRole,
  UserSessionProfile,
  UserUnitRoleDto,
  UsuarioAdminDto,
} from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../config/env.js';

export interface ValidateAutoRegisterResult {
  valido: boolean;
  erro: string | null;
}

export interface Fase1Repository {
  listPublicUnidades(): Promise<PublicUnidadeDto[]>;
  validateAutoRegister(input: {
    sn: string;
    email: string;
    unidadeId: string;
  }): Promise<ValidateAutoRegisterResult>;
  resolveUserByToken(token: string): Promise<UserSessionProfile | null>;
  updateOwnProfile(
    userId: string,
    token: string,
    input: { nome: string; telefone?: string | null; cargo?: string | null },
  ): Promise<UserSessionProfile>;

  listUnidades(token: string): Promise<UnidadeDto[]>;
  createUnidade(
    token: string,
    input: {
      codigo: string;
      nome: string;
      cnpjIdentificador?: string | null;
      endereco?: string | null;
      cidade?: string | null;
      uf?: string | null;
      dominiosEmailPermitidos: string[];
      configuracoesJson?: {
        permitir_auto_atribuicao: boolean;
        exigir_foto_conclusao: boolean;
      };
    },
  ): Promise<UnidadeDto>;
  updateUnidade(
    token: string,
    id: string,
    input: Partial<{
      codigo: string;
      nome: string;
      cnpjIdentificador: string | null;
      endereco: string | null;
      cidade: string | null;
      uf: string | null;
      dominiosEmailPermitidos: string[];
      configuracoesJson: {
        permitir_auto_atribuicao: boolean;
        exigir_foto_conclusao: boolean;
      };
      ativo: boolean;
    }>,
  ): Promise<UnidadeDto | null>;

  listSetores(token: string, unidadeId?: string): Promise<SetorDto[]>;
  createSetor(
    token: string,
    input: {
      unidadeId: string;
      nome: string;
      sigla?: string | null;
      descricao?: string | null;
    },
  ): Promise<SetorDto>;
  updateSetor(
    token: string,
    id: string,
    input: Partial<{
      nome: string;
      sigla: string | null;
      descricao: string | null;
      ativo: boolean;
    }>,
  ): Promise<SetorDto | null>;
  getSetorById(token: string, id: string): Promise<SetorDto | null>;

  listLocais(
    token: string,
    filters: { unidadeId?: string; setorId?: string },
  ): Promise<LocalDto[]>;
  createLocal(
    token: string,
    input: {
      unidadeId: string;
      setorId: string;
      nome: string;
      blocoPredio?: string | null;
      andar?: string | null;
      pontoReferencia?: string | null;
    },
  ): Promise<LocalDto>;
  updateLocal(
    token: string,
    id: string,
    input: Partial<{
      setorId: string;
      nome: string;
      blocoPredio: string | null;
      andar: string | null;
      pontoReferencia: string | null;
      ativo: boolean;
    }>,
  ): Promise<LocalDto | null>;
  getLocalById(token: string, id: string): Promise<LocalDto | null>;

  listCategorias(token: string, unidadeId?: string): Promise<CategoriaDto[]>;
  createCategoria(
    token: string,
    input: {
      unidadeId?: string | null;
      nome: string;
      descricao?: string | null;
      icone?: string | null;
      corHex: string;
      slaAtendimentoHoras?: number | null;
      slaResolucaoHoras?: number | null;
    },
  ): Promise<CategoriaDto>;
  updateCategoria(
    token: string,
    id: string,
    input: Partial<{
      unidadeId: string | null;
      nome: string;
      descricao: string | null;
      icone: string | null;
      corHex: string;
      slaAtendimentoHoras: number | null;
      slaResolucaoHoras: number | null;
      ativo: boolean;
    }>,
  ): Promise<CategoriaDto | null>;
  getCategoriaById(token: string, id: string): Promise<CategoriaDto | null>;

  listPrioridades(token: string): Promise<PrioridadeDto[]>;
  updatePrioridade(
    token: string,
    id: string,
    input: Partial<{
      nome: string;
      corHex: string;
      slaReferenciaHoras: number;
      padraoAbertura: boolean;
      ativo: boolean;
    }>,
  ): Promise<PrioridadeDto | null>;

  listUsuarios(
    token: string,
    unidadeId: string,
    query?: string,
  ): Promise<UsuarioAdminDto[]>;
  getUsuarioById(token: string, id: string): Promise<UsuarioAdminDto | null>;
  updateUsuario(
    token: string,
    id: string,
    input: Partial<{
      nome: string;
      sn: string;
      telefone: string | null;
      cargo: string | null;
      ativo: boolean;
    }>,
  ): Promise<UsuarioAdminDto | null>;
  addUsuarioVinculo(
    token: string,
    usuarioId: string,
    input: { unidadeId: string; perfil: UserRole },
  ): Promise<UserUnitRoleDto>;
  removeUsuarioVinculo(
    token: string,
    usuarioId: string,
    vinculoId: string,
  ): Promise<boolean>;
}

// ============================================================================
// Implementação Supabase (Produção / Desenvolvimento)
// ============================================================================

function mapUnidadeRow(row: Record<string, unknown>): UnidadeDto {
  const cfg = (row.configuracoes_json ?? {}) as Record<string, unknown>;
  return {
    id: String(row.id),
    codigo: String(row.codigo),
    nome: String(row.nome),
    cnpjIdentificador: (row.cnpj_identificador as string | null) ?? null,
    endereco: (row.endereco as string | null) ?? null,
    cidade: (row.cidade as string | null) ?? null,
    uf: (row.uf as string | null) ?? null,
    dominiosEmailPermitidos: Array.isArray(row.dominios_email_permitidos)
      ? (row.dominios_email_permitidos as string[])
      : [],
    configuracoesJson: {
      permitir_auto_atribuicao: Boolean(cfg.permitir_auto_atribuicao ?? true),
      exigir_foto_conclusao: Boolean(cfg.exigir_foto_conclusao ?? false),
    },
    ativo: Boolean(row.ativo),
  };
}

function mapSetorRow(row: Record<string, unknown>): SetorDto {
  return {
    id: String(row.id),
    unidadeId: String(row.unidade_id),
    nome: String(row.nome),
    sigla: (row.sigla as string | null) ?? null,
    descricao: (row.descricao as string | null) ?? null,
    ativo: Boolean(row.ativo),
  };
}

function mapLocalRow(row: Record<string, unknown>): LocalDto {
  return {
    id: String(row.id),
    unidadeId: String(row.unidade_id),
    setorId: String(row.setor_id),
    nome: String(row.nome),
    blocoPredio: (row.bloco_predio as string | null) ?? null,
    andar: (row.andar as string | null) ?? null,
    pontoReferencia: (row.ponto_referencia as string | null) ?? null,
    codigoEtiquetaQr: (row.codigo_etiqueta_qr as string | null) ?? null,
    ativo: Boolean(row.ativo),
  };
}

function mapCategoriaRow(row: Record<string, unknown>): CategoriaDto {
  return {
    id: String(row.id),
    unidadeId: (row.unidade_id as string | null) ?? null,
    nome: String(row.nome),
    descricao: (row.descricao as string | null) ?? null,
    icone: (row.icone as string | null) ?? null,
    corHex: String(row.cor_hex ?? '#2563EB'),
    slaAtendimentoHoras: (row.sla_atendimento_horas as number | null) ?? null,
    slaResolucaoHoras: (row.sla_resolucao_horas as number | null) ?? null,
    ativo: Boolean(row.ativo),
  };
}

function mapPrioridadeRow(row: Record<string, unknown>): PrioridadeDto {
  return {
    id: String(row.id),
    codigo: row.codigo as PriorityCode,
    nome: String(row.nome),
    nivelPeso: Number(row.nivel_peso),
    corHex: String(row.cor_hex),
    slaReferenciaHoras: Number(row.sla_referencia_horas),
    padraoAbertura: Boolean(row.padrao_abertura),
    ativo: Boolean(row.ativo),
  };
}

export class SupabaseFase1Repository implements Fase1Repository {
  private readonly url: string;
  private readonly anonKey: string;
  private readonly serviceRoleKey?: string;

  constructor(env: AppEnv) {
    if (!env.SUPABASE_URL || !(env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY)) {
      throw new Error(
        'SUPABASE_URL e SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY são obrigatórias para SupabaseFase1Repository.',
      );
    }
    this.url = env.SUPABASE_URL;
    this.anonKey = env.SUPABASE_ANON_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY!;
    this.serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  }

  private getAnonClient(): SupabaseClient {
    return createClient(this.url, this.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private getUserClient(token: string): SupabaseClient {
    return createClient(this.url, this.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private getAdminOrUserClient(token: string): SupabaseClient {
    if (this.serviceRoleKey) {
      return createClient(this.url, this.serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    return this.getUserClient(token);
  }

  async listPublicUnidades(): Promise<PublicUnidadeDto[]> {
    const { data, error } = await this.getAnonClient().rpc(
      'listar_unidades_autocadastro',
    );
    if (error) throw new Error(error.message);
    return (data ?? []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      codigo: String(row.codigo),
      nome: String(row.nome),
      dominiosEmailPermitidos: Array.isArray(row.dominios_email_permitidos)
        ? (row.dominios_email_permitidos as string[])
        : [],
    }));
  }

  async validateAutoRegister(input: {
    sn: string;
    email: string;
    unidadeId: string;
  }): Promise<ValidateAutoRegisterResult> {
    const { data, error } = await this.getAnonClient().rpc(
      'validar_autocadastro',
      {
        p_sn: input.sn,
        p_email: input.email,
        p_unidade_id: input.unidadeId,
      },
    );
    if (error) throw new Error(error.message);
    const result = (data ?? {}) as Record<string, unknown>;
    return {
      valido: Boolean(result.valido),
      erro: (result.erro as string | null) ?? null,
    };
  }

  async resolveUserByToken(token: string): Promise<UserSessionProfile | null> {
    const userClient = this.getUserClient(token);
    const { data: authData, error: authError } = await userClient.auth.getUser(
      token,
    );
    if (authError || !authData.user) return null;

    const db = this.getAdminOrUserClient(token);
    const { data: userRow, error: userError } = await db
      .from('usuarios')
      .select('id, sn, nome, email, telefone, cargo, ativo')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (userError || !userRow) return null;

    const { data: vinculosRows } = await db
      .from('usuario_perfis_unidade')
      .select(
        'id, unidade_id, ativo, perfis(codigo), unidades(codigo, nome)',
      )
      .eq('usuario_id', authData.user.id);

    const vinculos: UserUnitRoleDto[] = (vinculosRows ?? []).map(
      (v: Record<string, unknown>) => {
        const perfilObj = (v.perfis ?? {}) as Record<string, unknown>;
        const unidadeObj = (v.unidades ?? {}) as Record<string, unknown>;
        return {
          id: String(v.id),
          unidadeId: String(v.unidade_id),
          unidadeCodigo: String(unidadeObj.codigo ?? ''),
          unidadeNome: String(unidadeObj.nome ?? ''),
          perfil: perfilObj.codigo as UserRole,
          ativo: Boolean(v.ativo),
        };
      },
    );

    return {
      id: String(userRow.id),
      sn: String(userRow.sn),
      nome: String(userRow.nome),
      email: String(userRow.email),
      telefone: (userRow.telefone as string | null) ?? null,
      cargo: (userRow.cargo as string | null) ?? null,
      ativo: Boolean(userRow.ativo),
      vinculos,
    };
  }

  async updateOwnProfile(
    userId: string,
    token: string,
    input: { nome: string; telefone?: string | null; cargo?: string | null },
  ): Promise<UserSessionProfile> {
    const db = this.getUserClient(token);
    const { error } = await db
      .from('usuarios')
      .update({
        nome: input.nome,
        telefone: input.telefone ?? null,
        cargo: input.cargo ?? null,
      })
      .eq('id', userId);
    if (error) throw new Error(error.message);
    const updated = await this.resolveUserByToken(token);
    if (!updated) throw new Error('Perfil não encontrado após atualização.');
    return updated;
  }

  async listUnidades(token: string): Promise<UnidadeDto[]> {
    const { data, error } = await this.getUserClient(token)
      .from('unidades')
      .select('*')
      .order('nome', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapUnidadeRow);
  }

  async createUnidade(
    token: string,
    input: {
      codigo: string;
      nome: string;
      cnpjIdentificador?: string | null;
      endereco?: string | null;
      cidade?: string | null;
      uf?: string | null;
      dominiosEmailPermitidos: string[];
      configuracoesJson?: {
        permitir_auto_atribuicao: boolean;
        exigir_foto_conclusao: boolean;
      };
    },
  ): Promise<UnidadeDto> {
    const { data, error } = await this.getUserClient(token)
      .from('unidades')
      .insert({
        codigo: input.codigo,
        nome: input.nome,
        cnpj_identificador: input.cnpjIdentificador ?? null,
        endereco: input.endereco ?? null,
        cidade: input.cidade ?? null,
        uf: input.uf ?? null,
        dominios_email_permitidos: input.dominiosEmailPermitidos,
        ...(input.configuracoesJson
          ? { configuracoes_json: input.configuracoesJson }
          : {}),
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapUnidadeRow(data as Record<string, unknown>);
  }

  async updateUnidade(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<UnidadeDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.codigo !== undefined) patch.codigo = input.codigo;
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.cnpjIdentificador !== undefined)
      patch.cnpj_identificador = input.cnpjIdentificador;
    if (input.endereco !== undefined) patch.endereco = input.endereco;
    if (input.cidade !== undefined) patch.cidade = input.cidade;
    if (input.uf !== undefined) patch.uf = input.uf;
    if (input.dominiosEmailPermitidos !== undefined)
      patch.dominios_email_permitidos = input.dominiosEmailPermitidos;
    if (input.configuracoesJson !== undefined)
      patch.configuracoes_json = input.configuracoesJson;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { data, error } = await this.getUserClient(token)
      .from('unidades')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapUnidadeRow(data as Record<string, unknown>) : null;
  }

  async listSetores(token: string, unidadeId?: string): Promise<SetorDto[]> {
    let query = this.getUserClient(token)
      .from('setores')
      .select('*')
      .order('nome', { ascending: true });
    if (unidadeId) query = query.eq('unidade_id', unidadeId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapSetorRow);
  }

  async createSetor(
    token: string,
    input: {
      unidadeId: string;
      nome: string;
      sigla?: string | null;
      descricao?: string | null;
    },
  ): Promise<SetorDto> {
    const { data, error } = await this.getUserClient(token)
      .from('setores')
      .insert({
        unidade_id: input.unidadeId,
        nome: input.nome,
        sigla: input.sigla ?? null,
        descricao: input.descricao ?? null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapSetorRow(data as Record<string, unknown>);
  }

  async updateSetor(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<SetorDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.sigla !== undefined) patch.sigla = input.sigla;
    if (input.descricao !== undefined) patch.descricao = input.descricao;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { data, error } = await this.getUserClient(token)
      .from('setores')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSetorRow(data as Record<string, unknown>) : null;
  }

  async getSetorById(token: string, id: string): Promise<SetorDto | null> {
    const { data, error } = await this.getUserClient(token)
      .from('setores')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapSetorRow(data as Record<string, unknown>) : null;
  }

  async listLocais(
    token: string,
    filters: { unidadeId?: string; setorId?: string },
  ): Promise<LocalDto[]> {
    let query = this.getUserClient(token)
      .from('locais')
      .select('*')
      .order('nome', { ascending: true });
    if (filters.unidadeId) query = query.eq('unidade_id', filters.unidadeId);
    if (filters.setorId) query = query.eq('setor_id', filters.setorId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapLocalRow);
  }

  async createLocal(
    token: string,
    input: {
      unidadeId: string;
      setorId: string;
      nome: string;
      blocoPredio?: string | null;
      andar?: string | null;
      pontoReferencia?: string | null;
    },
  ): Promise<LocalDto> {
    const { data, error } = await this.getUserClient(token)
      .from('locais')
      .insert({
        unidade_id: input.unidadeId,
        setor_id: input.setorId,
        nome: input.nome,
        bloco_predio: input.blocoPredio ?? null,
        andar: input.andar ?? null,
        ponto_referencia: input.pontoReferencia ?? null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapLocalRow(data as Record<string, unknown>);
  }

  async updateLocal(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<LocalDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.setorId !== undefined) patch.setor_id = input.setorId;
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.blocoPredio !== undefined) patch.bloco_predio = input.blocoPredio;
    if (input.andar !== undefined) patch.andar = input.andar;
    if (input.pontoReferencia !== undefined)
      patch.ponto_referencia = input.pontoReferencia;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { data, error } = await this.getUserClient(token)
      .from('locais')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapLocalRow(data as Record<string, unknown>) : null;
  }

  async getLocalById(token: string, id: string): Promise<LocalDto | null> {
    const { data, error } = await this.getUserClient(token)
      .from('locais')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapLocalRow(data as Record<string, unknown>) : null;
  }

  async listCategorias(
    token: string,
    unidadeId?: string,
  ): Promise<CategoriaDto[]> {
    let query = this.getUserClient(token)
      .from('categorias')
      .select('*')
      .order('nome', { ascending: true });
    if (unidadeId) {
      query = query.or(`unidade_id.is.null,unidade_id.eq.${unidadeId}`);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapCategoriaRow);
  }

  async createCategoria(
    token: string,
    input: {
      unidadeId?: string | null;
      nome: string;
      descricao?: string | null;
      icone?: string | null;
      corHex: string;
      slaAtendimentoHoras?: number | null;
      slaResolucaoHoras?: number | null;
    },
  ): Promise<CategoriaDto> {
    const { data, error } = await this.getUserClient(token)
      .from('categorias')
      .insert({
        unidade_id: input.unidadeId ?? null,
        nome: input.nome,
        descricao: input.descricao ?? null,
        icone: input.icone ?? null,
        cor_hex: input.corHex,
        sla_atendimento_horas: input.slaAtendimentoHoras ?? null,
        sla_resolucao_horas: input.slaResolucaoHoras ?? null,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapCategoriaRow(data as Record<string, unknown>);
  }

  async updateCategoria(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<CategoriaDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.descricao !== undefined) patch.descricao = input.descricao;
    if (input.icone !== undefined) patch.icone = input.icone;
    if (input.corHex !== undefined) patch.cor_hex = input.corHex;
    if (input.slaAtendimentoHoras !== undefined)
      patch.sla_atendimento_horas = input.slaAtendimentoHoras;
    if (input.slaResolucaoHoras !== undefined)
      patch.sla_resolucao_horas = input.slaResolucaoHoras;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { data, error } = await this.getUserClient(token)
      .from('categorias')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapCategoriaRow(data as Record<string, unknown>) : null;
  }

  async getCategoriaById(
    token: string,
    id: string,
  ): Promise<CategoriaDto | null> {
    const { data, error } = await this.getUserClient(token)
      .from('categorias')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapCategoriaRow(data as Record<string, unknown>) : null;
  }

  async listPrioridades(token: string): Promise<PrioridadeDto[]> {
    const { data, error } = await this.getUserClient(token)
      .from('prioridades')
      .select('*')
      .order('nivel_peso', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []).map(mapPrioridadeRow);
  }

  async updatePrioridade(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<PrioridadeDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.corHex !== undefined) patch.cor_hex = input.corHex;
    if (input.slaReferenciaHoras !== undefined)
      patch.sla_referencia_horas = input.slaReferenciaHoras;
    if (input.padraoAbertura !== undefined)
      patch.padrao_abertura = input.padraoAbertura;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { data, error } = await this.getUserClient(token)
      .from('prioridades')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapPrioridadeRow(data as Record<string, unknown>) : null;
  }

  async listUsuarios(
    token: string,
    unidadeId: string,
    query?: string,
  ): Promise<UsuarioAdminDto[]> {
    const db = this.getUserClient(token);
    const { data: vinculosData, error: vErr } = await db
      .from('usuario_perfis_unidade')
      .select(
        'id, usuario_id, unidade_id, ativo, perfis(codigo), unidades(codigo, nome)',
      )
      .eq('unidade_id', unidadeId);

    if (vErr) throw new Error(vErr.message);
    const userIds = Array.from(
      new Set(
        (vinculosData ?? []).map((v: Record<string, unknown>) =>
          String(v.usuario_id),
        ),
      ),
    );
    if (userIds.length === 0) return [];

    let userQuery = db
      .from('usuarios')
      .select('id, sn, nome, email, telefone, cargo, ativo')
      .in('id', userIds)
      .order('nome', { ascending: true });

    if (query && query.trim()) {
      const q = query.trim();
      userQuery = userQuery.or(
        `nome.ilike.%${q}%,email.ilike.%${q}%,sn.ilike.%${q}%`,
      );
    }

    const { data: usersData, error: uErr } = await userQuery;
    if (uErr) throw new Error(uErr.message);

    return (usersData ?? []).map((u: Record<string, unknown>) => ({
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
          const perfilObj = (v.perfis ?? {}) as Record<string, unknown>;
          const unidadeObj = (v.unidades ?? {}) as Record<string, unknown>;
          return {
            id: String(v.id),
            unidadeId: String(v.unidade_id),
            unidadeCodigo: String(unidadeObj.codigo ?? ''),
            unidadeNome: String(unidadeObj.nome ?? ''),
            perfil: perfilObj.codigo as UserRole,
            ativo: Boolean(v.ativo),
          };
        }),
    }));
  }

  async getUsuarioById(
    token: string,
    id: string,
  ): Promise<UsuarioAdminDto | null> {
    const db = this.getUserClient(token);
    const { data: userRow, error } = await db
      .from('usuarios')
      .select('id, sn, nome, email, telefone, cargo, ativo')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!userRow) return null;

    const { data: vinculosData } = await db
      .from('usuario_perfis_unidade')
      .select(
        'id, usuario_id, unidade_id, ativo, perfis(codigo), unidades(codigo, nome)',
      )
      .eq('usuario_id', id);

    return {
      id: String(userRow.id),
      sn: String(userRow.sn),
      nome: String(userRow.nome),
      email: String(userRow.email),
      telefone: (userRow.telefone as string | null) ?? null,
      cargo: (userRow.cargo as string | null) ?? null,
      ativo: Boolean(userRow.ativo),
      vinculos: (vinculosData ?? []).map((v: Record<string, unknown>) => {
        const perfilObj = (v.perfis ?? {}) as Record<string, unknown>;
        const unidadeObj = (v.unidades ?? {}) as Record<string, unknown>;
        return {
          id: String(v.id),
          unidadeId: String(v.unidade_id),
          unidadeCodigo: String(unidadeObj.codigo ?? ''),
          unidadeNome: String(unidadeObj.nome ?? ''),
          perfil: perfilObj.codigo as UserRole,
          ativo: Boolean(v.ativo),
        };
      }),
    };
  }

  async updateUsuario(
    token: string,
    id: string,
    input: Record<string, unknown>,
  ): Promise<UsuarioAdminDto | null> {
    const patch: Record<string, unknown> = {};
    if (input.nome !== undefined) patch.nome = input.nome;
    if (input.sn !== undefined) patch.sn = input.sn;
    if (input.telefone !== undefined) patch.telefone = input.telefone;
    if (input.cargo !== undefined) patch.cargo = input.cargo;
    if (input.ativo !== undefined) patch.ativo = input.ativo;

    const { error } = await this.getUserClient(token)
      .from('usuarios')
      .update(patch)
      .eq('id', id);
    if (error) throw new Error(error.message);
    return this.getUsuarioById(token, id);
  }

  async addUsuarioVinculo(
    token: string,
    usuarioId: string,
    input: { unidadeId: string; perfil: UserRole },
  ): Promise<UserUnitRoleDto> {
    const db = this.getUserClient(token);
    const { data: perfilRow, error: pErr } = await db
      .from('perfis')
      .select('id, codigo')
      .eq('codigo', input.perfil)
      .single();
    if (pErr || !perfilRow) throw new Error('Perfil não encontrado.');

    const { data, error } = await db
      .from('usuario_perfis_unidade')
      .upsert(
        {
          usuario_id: usuarioId,
          perfil_id: perfilRow.id,
          unidade_id: input.unidadeId,
          ativo: true,
        },
        { onConflict: 'usuario_id,perfil_id,unidade_id' },
      )
      .select('id, unidade_id, ativo, unidades(codigo, nome)')
      .single();
    if (error) throw new Error(error.message);

    const rawUnidade = (
      Array.isArray(data.unidades) ? data.unidades[0] : data.unidades
    ) as unknown;
    const unidadeObj = (rawUnidade ?? {}) as Record<string, unknown>;
    return {
      id: String(data.id),
      unidadeId: String(data.unidade_id),
      unidadeCodigo: String(unidadeObj.codigo ?? ''),
      unidadeNome: String(unidadeObj.nome ?? ''),
      perfil: input.perfil,
      ativo: Boolean(data.ativo),
    };
  }

  async removeUsuarioVinculo(
    token: string,
    usuarioId: string,
    vinculoId: string,
  ): Promise<boolean> {
    const { data, error } = await this.getUserClient(token)
      .from('usuario_perfis_unidade')
      .update({ ativo: false })
      .eq('id', vinculoId)
      .eq('usuario_id', usuarioId)
      .select('id');
    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }
}

// ============================================================================
// Implementação In-Memory (Testes Automatizados Anti-IDOR e RBAC)
// ============================================================================

export class InMemoryFase1Repository implements Fase1Repository {
  public unidades: UnidadeDto[] = [];
  public setores: SetorDto[] = [];
  public locais: LocalDto[] = [];
  public categorias: CategoriaDto[] = [];
  public prioridades: PrioridadeDto[] = [
    {
      id: 'aaaa1111-1111-4111-8111-111111111111',
      codigo: 'BAIXA',
      nome: 'Baixa',
      nivelPeso: 1,
      corHex: '#64748B',
      slaReferenciaHoras: 72,
      padraoAbertura: false,
      ativo: true,
    },
    {
      id: 'aaaa2222-2222-4222-8222-222222222222',
      codigo: 'MEDIA',
      nome: 'Média',
      nivelPeso: 2,
      corHex: '#0284C7',
      slaReferenciaHoras: 24,
      padraoAbertura: true,
      ativo: true,
    },
    {
      id: 'aaaa3333-3333-4333-8333-333333333333',
      codigo: 'ALTA',
      nome: 'Alta',
      nivelPeso: 3,
      corHex: '#EA580C',
      slaReferenciaHoras: 8,
      padraoAbertura: false,
      ativo: true,
    },
    {
      id: 'aaaa4444-4444-4444-8444-444444444444',
      codigo: 'URGENTE',
      nome: 'Urgente',
      nivelPeso: 4,
      corHex: '#DC2626',
      slaReferenciaHoras: 2,
      padraoAbertura: false,
      ativo: true,
    },
  ];
  public usuarios = new Map<string, UsuarioAdminDto>();
  public tokens = new Map<string, string>();

  async listPublicUnidades(): Promise<PublicUnidadeDto[]> {
    return this.unidades
      .filter((u) => u.ativo)
      .map((u) => ({
        id: u.id,
        codigo: u.codigo,
        nome: u.nome,
        dominiosEmailPermitidos: u.dominiosEmailPermitidos,
      }));
  }

  async validateAutoRegister(input: {
    sn: string;
    email: string;
    unidadeId: string;
  }): Promise<ValidateAutoRegisterResult> {
    if (!/^\d{7}$/.test(input.sn)) {
      return {
        valido: false,
        erro: 'O número funcional (SN) deve conter exatamente 7 dígitos numéricos.',
      };
    }
    const unidade = this.unidades.find(
      (u) => u.id === input.unidadeId && u.ativo,
    );
    if (!unidade) {
      return { valido: false, erro: 'Unidade selecionada inválida ou inativa.' };
    }
    const emailLower = input.email.trim().toLowerCase();
    const dominio = emailLower.split('@')[1] ?? '';
    if (
      unidade.dominiosEmailPermitidos.length > 0 &&
      !unidade.dominiosEmailPermitidos.includes(dominio)
    ) {
      return {
        valido: false,
        erro: `O domínio @${dominio} não está autorizado para esta unidade.`,
      };
    }
    for (const u of this.usuarios.values()) {
      if (u.sn === input.sn) {
        return {
          valido: false,
          erro: 'Já existe um colaborador cadastrado com este número funcional (SN).',
        };
      }
      if (u.email.toLowerCase() === emailLower) {
        return {
          valido: false,
          erro: 'Já existe um colaborador cadastrado com este e-mail.',
        };
      }
    }
    return { valido: true, erro: null };
  }

  async resolveUserByToken(token: string): Promise<UserSessionProfile | null> {
    const userId = this.tokens.get(token);
    if (!userId) return null;
    const u = this.usuarios.get(userId);
    if (!u) return null;
    return { ...u, vinculos: [...u.vinculos] };
  }

  async updateOwnProfile(
    userId: string,
    _token: string,
    input: { nome: string; telefone?: string | null; cargo?: string | null },
  ): Promise<UserSessionProfile> {
    const u = this.usuarios.get(userId);
    if (!u) throw new Error('Usuário não encontrado.');
    u.nome = input.nome;
    u.telefone = input.telefone ?? null;
    u.cargo = input.cargo ?? null;
    return { ...u, vinculos: [...u.vinculos] };
  }

  async listUnidades(): Promise<UnidadeDto[]> {
    return [...this.unidades];
  }

  async createUnidade(
    _token: string,
    input: {
      codigo: string;
      nome: string;
      cnpjIdentificador?: string | null;
      endereco?: string | null;
      cidade?: string | null;
      uf?: string | null;
      dominiosEmailPermitidos: string[];
      configuracoesJson?: {
        permitir_auto_atribuicao: boolean;
        exigir_foto_conclusao: boolean;
      };
    },
  ): Promise<UnidadeDto> {
    const created: UnidadeDto = {
      id: randomUUID(),
      codigo: input.codigo,
      nome: input.nome,
      cnpjIdentificador: input.cnpjIdentificador ?? null,
      endereco: input.endereco ?? null,
      cidade: input.cidade ?? null,
      uf: input.uf ?? null,
      dominiosEmailPermitidos: input.dominiosEmailPermitidos,
      configuracoesJson: input.configuracoesJson ?? {
        permitir_auto_atribuicao: true,
        exigir_foto_conclusao: false,
      },
      ativo: true,
    };
    this.unidades.push(created);
    return created;
  }

  async updateUnidade(
    _token: string,
    id: string,
    input: Partial<UnidadeDto>,
  ): Promise<UnidadeDto | null> {
    const u = this.unidades.find((item) => item.id === id);
    if (!u) return null;
    Object.assign(u, input);
    return u;
  }

  async listSetores(_token: string, unidadeId?: string): Promise<SetorDto[]> {
    return unidadeId
      ? this.setores.filter((s) => s.unidadeId === unidadeId)
      : [...this.setores];
  }

  async createSetor(
    _token: string,
    input: {
      unidadeId: string;
      nome: string;
      sigla?: string | null;
      descricao?: string | null;
    },
  ): Promise<SetorDto> {
    const created: SetorDto = {
      id: randomUUID(),
      unidadeId: input.unidadeId,
      nome: input.nome,
      sigla: input.sigla ?? null,
      descricao: input.descricao ?? null,
      ativo: true,
    };
    this.setores.push(created);
    return created;
  }

  async updateSetor(
    _token: string,
    id: string,
    input: Partial<SetorDto>,
  ): Promise<SetorDto | null> {
    const s = this.setores.find((item) => item.id === id);
    if (!s) return null;
    Object.assign(s, input);
    return s;
  }

  async getSetorById(_token: string, id: string): Promise<SetorDto | null> {
    return this.setores.find((s) => s.id === id) ?? null;
  }

  async listLocais(
    _token: string,
    filters: { unidadeId?: string; setorId?: string },
  ): Promise<LocalDto[]> {
    return this.locais.filter((l) => {
      if (filters.unidadeId && l.unidadeId !== filters.unidadeId) return false;
      if (filters.setorId && l.setorId !== filters.setorId) return false;
      return true;
    });
  }

  async createLocal(
    _token: string,
    input: {
      unidadeId: string;
      setorId: string;
      nome: string;
      blocoPredio?: string | null;
      andar?: string | null;
      pontoReferencia?: string | null;
    },
  ): Promise<LocalDto> {
    const created: LocalDto = {
      id: randomUUID(),
      unidadeId: input.unidadeId,
      setorId: input.setorId,
      nome: input.nome,
      blocoPredio: input.blocoPredio ?? null,
      andar: input.andar ?? null,
      pontoReferencia: input.pontoReferencia ?? null,
      codigoEtiquetaQr: null,
      ativo: true,
    };
    this.locais.push(created);
    return created;
  }

  async updateLocal(
    _token: string,
    id: string,
    input: Partial<LocalDto>,
  ): Promise<LocalDto | null> {
    const l = this.locais.find((item) => item.id === id);
    if (!l) return null;
    Object.assign(l, input);
    return l;
  }

  async getLocalById(_token: string, id: string): Promise<LocalDto | null> {
    return this.locais.find((l) => l.id === id) ?? null;
  }

  async listCategorias(
    _token: string,
    unidadeId?: string,
  ): Promise<CategoriaDto[]> {
    return unidadeId
      ? this.categorias.filter(
          (c) => c.unidadeId === null || c.unidadeId === unidadeId,
        )
      : [...this.categorias];
  }

  async createCategoria(
    _token: string,
    input: {
      unidadeId?: string | null;
      nome: string;
      descricao?: string | null;
      icone?: string | null;
      corHex: string;
      slaAtendimentoHoras?: number | null;
      slaResolucaoHoras?: number | null;
    },
  ): Promise<CategoriaDto> {
    const created: CategoriaDto = {
      id: randomUUID(),
      unidadeId: input.unidadeId ?? null,
      nome: input.nome,
      descricao: input.descricao ?? null,
      icone: input.icone ?? null,
      corHex: input.corHex,
      slaAtendimentoHoras: input.slaAtendimentoHoras ?? null,
      slaResolucaoHoras: input.slaResolucaoHoras ?? null,
      ativo: true,
    };
    this.categorias.push(created);
    return created;
  }

  async updateCategoria(
    _token: string,
    id: string,
    input: Partial<CategoriaDto>,
  ): Promise<CategoriaDto | null> {
    const c = this.categorias.find((item) => item.id === id);
    if (!c) return null;
    Object.assign(c, input);
    return c;
  }

  async getCategoriaById(
    _token: string,
    id: string,
  ): Promise<CategoriaDto | null> {
    return this.categorias.find((c) => c.id === id) ?? null;
  }

  async listPrioridades(): Promise<PrioridadeDto[]> {
    return [...this.prioridades];
  }

  async updatePrioridade(
    _token: string,
    id: string,
    input: Partial<PrioridadeDto>,
  ): Promise<PrioridadeDto | null> {
    const p = this.prioridades.find((item) => item.id === id);
    if (!p) return null;
    Object.assign(p, input);
    return p;
  }

  async listUsuarios(
    _token: string,
    unidadeId: string,
    query?: string,
  ): Promise<UsuarioAdminDto[]> {
    const q = query?.trim().toLowerCase();
    return Array.from(this.usuarios.values()).filter((u) => {
      const hasUnit = u.vinculos.some((v) => v.unidadeId === unidadeId);
      if (!hasUnit) return false;
      if (!q) return true;
      return (
        u.nome.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.sn.includes(q)
      );
    });
  }

  async getUsuarioById(
    _token: string,
    id: string,
  ): Promise<UsuarioAdminDto | null> {
    return this.usuarios.get(id) ?? null;
  }

  async updateUsuario(
    _token: string,
    id: string,
    input: Partial<UsuarioAdminDto>,
  ): Promise<UsuarioAdminDto | null> {
    const u = this.usuarios.get(id);
    if (!u) return null;
    Object.assign(u, input);
    return u;
  }

  async addUsuarioVinculo(
    _token: string,
    usuarioId: string,
    input: { unidadeId: string; perfil: UserRole },
  ): Promise<UserUnitRoleDto> {
    const u = this.usuarios.get(usuarioId);
    const unidade = this.unidades.find((item) => item.id === input.unidadeId);
    if (!u || !unidade) {
      throw new Error('Usuário ou unidade não encontrado.');
    }
    const existing = u.vinculos.find(
      (v) => v.unidadeId === input.unidadeId && v.perfil === input.perfil,
    );
    if (existing) {
      existing.ativo = true;
      return existing;
    }
    const vinculo: UserUnitRoleDto = {
      id: randomUUID(),
      unidadeId: unidade.id,
      unidadeCodigo: unidade.codigo,
      unidadeNome: unidade.nome,
      perfil: input.perfil,
      ativo: true,
    };
    u.vinculos.push(vinculo);
    return vinculo;
  }

  async removeUsuarioVinculo(
    _token: string,
    usuarioId: string,
    vinculoId: string,
  ): Promise<boolean> {
    const u = this.usuarios.get(usuarioId);
    if (!u) return false;
    const v = u.vinculos.find((item) => item.id === vinculoId);
    if (!v) return false;
    v.ativo = false;
    return true;
  }
}
