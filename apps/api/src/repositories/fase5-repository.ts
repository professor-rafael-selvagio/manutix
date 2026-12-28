import { randomUUID } from 'node:crypto';
import type { ComentarioDto, NotificacaoDto } from '@manutix/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppEnv } from '../config/env.js';
import type { InMemoryFase1Repository } from './fase1-repository.js';
import type { InMemoryFase2Repository } from './fase2-repository.js';

export interface Fase5Repository {
  listComentarios(
    token: string,
    solicitacaoId: string,
    includeInterno: boolean,
  ): Promise<ComentarioDto[]>;

  createComentario(
    token: string,
    autorId: string,
    solicitacaoId: string,
    input: { mensagem: string; interno: boolean },
  ): Promise<ComentarioDto>;

  listNotificacoes(
    token: string,
    usuarioId: string,
  ): Promise<{ notificacoes: NotificacaoDto[]; naoLidas: number }>;

  markNotificacaoLida(
    token: string,
    usuarioId: string,
    notificacaoId: string,
  ): Promise<boolean>;

  markAllNotificacoesLidas(
    token: string,
    usuarioId: string,
  ): Promise<number>;
}

export class SupabaseFase5Repository implements Fase5Repository {
  private readonly url: string;
  private readonly anonKey: string;

  constructor(env: AppEnv) {
    if (
      !env.SUPABASE_URL ||
      !(env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY)
    ) {
      throw new Error(
        'SUPABASE_URL e SUPABASE_ANON_KEY/SUPABASE_SERVICE_ROLE_KEY são obrigatórias para SupabaseFase5Repository.',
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

  async listComentarios(
    token: string,
    solicitacaoId: string,
    includeInterno: boolean,
  ): Promise<ComentarioDto[]> {
    let query = this.getUserClient(token)
      .from('comentarios')
      .select('*, autor:usuarios!comentarios_autor_id_fkey(nome, sn)')
      .eq('solicitacao_id', solicitacaoId)
      .order('criado_em', { ascending: true });

    if (!includeInterno) {
      query = query.eq('interno', false);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data ?? []).map((row: Record<string, unknown>) => {
      const autor = (
        Array.isArray(row.autor) ? row.autor[0] : row.autor
      ) as Record<string, unknown> | undefined;
      return {
        id: String(row.id),
        solicitacaoId: String(row.solicitacao_id),
        autorId: String(row.autor_id),
        autorNome: autor ? String(autor.nome ?? '') : undefined,
        autorSn: autor ? String(autor.sn ?? '') : undefined,
        mensagem: String(row.mensagem),
        interno: Boolean(row.interno),
        criadoEm: String(row.criado_em),
      };
    });
  }

  async createComentario(
    token: string,
    autorId: string,
    solicitacaoId: string,
    input: { mensagem: string; interno: boolean },
  ): Promise<ComentarioDto> {
    const { data, error } = await this.getUserClient(token)
      .from('comentarios')
      .insert({
        solicitacao_id: solicitacaoId,
        autor_id: autorId,
        mensagem: input.mensagem,
        interno: input.interno,
      })
      .select('*, autor:usuarios!comentarios_autor_id_fkey(nome, sn)')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Erro ao publicar comentário.');
    }

    const autor = (
      Array.isArray(data.autor) ? data.autor[0] : data.autor
    ) as Record<string, unknown> | undefined;

    return {
      id: String(data.id),
      solicitacaoId: String(data.solicitacao_id),
      autorId: String(data.autor_id),
      autorNome: autor ? String(autor.nome ?? '') : undefined,
      autorSn: autor ? String(autor.sn ?? '') : undefined,
      mensagem: String(data.mensagem),
      interno: Boolean(data.interno),
      criadoEm: String(data.criado_em),
    };
  }

  async listNotificacoes(
    token: string,
    usuarioId: string,
  ): Promise<{ notificacoes: NotificacaoDto[]; naoLidas: number }> {
    const { data, error } = await this.getUserClient(token)
      .from('notificacoes')
      .select('*')
      .eq('usuario_id', usuarioId)
      .order('criado_em', { ascending: false })
      .limit(50);

    if (error) throw new Error(error.message);

    const notificacoes: NotificacaoDto[] = (data ?? []).map(
      (n: Record<string, unknown>) => ({
        id: String(n.id),
        usuarioId: String(n.usuario_id),
        solicitacaoId: (n.solicitacao_id as string | null) ?? null,
        tipoEvento: String(n.tipo_evento),
        titulo: String(n.titulo),
        resumo: String(n.resumo),
        canal: n.canal as 'IN_APP' | 'EMAIL' | 'PUSH',
        lida: Boolean(n.lida),
        lidaEm: (n.lida_em as string | null) ?? null,
        criadoEm: String(n.criado_em),
      }),
    );

    const naoLidas = notificacoes.filter((n) => !n.lida).length;
    return { notificacoes, naoLidas };
  }

  async markNotificacaoLida(
    token: string,
    usuarioId: string,
    notificacaoId: string,
  ): Promise<boolean> {
    const { data, error } = await this.getUserClient(token)
      .from('notificacoes')
      .update({ lida: true, lida_em: new Date().toISOString() })
      .eq('id', notificacaoId)
      .eq('usuario_id', usuarioId)
      .select('id');

    if (error) throw new Error(error.message);
    return (data ?? []).length > 0;
  }

  async markAllNotificacoesLidas(
    token: string,
    usuarioId: string,
  ): Promise<number> {
    const { data, error } = await this.getUserClient(token)
      .from('notificacoes')
      .update({ lida: true, lida_em: new Date().toISOString() })
      .eq('usuario_id', usuarioId)
      .eq('lida', false)
      .select('id');

    if (error) throw new Error(error.message);
    return (data ?? []).length;
  }
}

// ============================================================================
// Implementação In-Memory (Testes Automatizados)
// ============================================================================

export class InMemoryFase5Repository implements Fase5Repository {
  public comentarios: ComentarioDto[] = [];
  public notificacoes: NotificacaoDto[] = [];

  constructor(
    private readonly repo1: InMemoryFase1Repository,
    private readonly repo2: InMemoryFase2Repository,
  ) {}

  async listComentarios(
    _token: string,
    solicitacaoId: string,
    includeInterno: boolean,
  ): Promise<ComentarioDto[]> {
    return this.comentarios.filter((c) => {
      if (c.solicitacaoId !== solicitacaoId) return false;
      if (!includeInterno && c.interno) return false;
      return true;
    });
  }

  async createComentario(
    _token: string,
    autorId: string,
    solicitacaoId: string,
    input: { mensagem: string; interno: boolean },
  ): Promise<ComentarioDto> {
    const autor = this.repo1.usuarios.get(autorId);
    const now = new Date().toISOString();
    const created: ComentarioDto = {
      id: randomUUID(),
      solicitacaoId,
      autorId,
      autorNome: autor?.nome,
      autorSn: autor?.sn,
      mensagem: input.mensagem,
      interno: input.interno,
      criadoEm: now,
    };
    this.comentarios.push(created);

    const sol = this.repo2.solicitacoes.find((s) => s.id === solicitacaoId);
    if (sol && !input.interno && sol.solicitanteId !== autorId) {
      this.notificacoes.unshift({
        id: randomUUID(),
        usuarioId: sol.solicitanteId,
        solicitacaoId,
        tipoEvento: 'NOVO_COMENTARIO',
        titulo: `Novo comentário em ${sol.protocolo}`,
        resumo: input.mensagem.slice(0, 160),
        canal: 'IN_APP',
        lida: false,
        lidaEm: null,
        criadoEm: now,
      });
    }

    return created;
  }

  async listNotificacoes(
    _token: string,
    usuarioId: string,
  ): Promise<{ notificacoes: NotificacaoDto[]; naoLidas: number }> {
    const list = this.notificacoes.filter((n) => n.usuarioId === usuarioId);
    return {
      notificacoes: list,
      naoLidas: list.filter((n) => !n.lida).length,
    };
  }

  async markNotificacaoLida(
    _token: string,
    usuarioId: string,
    notificacaoId: string,
  ): Promise<boolean> {
    const n = this.notificacoes.find(
      (item) => item.id === notificacaoId && item.usuarioId === usuarioId,
    );
    if (!n) return false;
    n.lida = true;
    n.lidaEm = new Date().toISOString();
    return true;
  }

  async markAllNotificacoesLidas(
    _token: string,
    usuarioId: string,
  ): Promise<number> {
    let count = 0;
    const now = new Date().toISOString();
    for (const n of this.notificacoes) {
      if (n.usuarioId === usuarioId && !n.lida) {
        n.lida = true;
        n.lidaEm = now;
        count += 1;
      }
    }
    return count;
  }
}
