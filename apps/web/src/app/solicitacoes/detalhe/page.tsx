'use client';

import {
  ComentarioCreateSchema,
  ConcluirSolicitacaoSchema,
  getAllowedNextStatuses,
  MATERIAL_UNITS,
  type AnexoContexto,
  type AnexoDto,
  type CategoriaDto,
  type ComentarioDto,
  type HistoricoStatusDto,
  type MaterialSugestaoDto,
  type MaterialUnit,
  type PriorityCode,
  type PrioridadeDto,
  type RequestStatus,
  type ServicoExecutadoDto,
  type SolicitacaoDetalheDto,
  type SolicitacaoResponsavelDto,
  type TecnicoUnidadeDto,
  type TipoArquivo,
} from '@manutix/shared';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Hand,
  Lock,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Send,
  Shield,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { MediaPicker } from '@/components/media-picker';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAuth } from '@/contexts/auth-context';
import type { SelectedMediaItem } from '@/lib/media';
import { getSupabaseBrowserClient } from '@/lib/supabase';

interface MaterialDraftRow {
  descricaoMaterial: string;
  quantidade: string;
  unidadeMedida: MaterialUnit;
}

function SolicitacaoDetalheContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id');
  const { profile, rolesInSelectedUnit, isManutencao, isGestor, loading } =
    useAuth();

  const [detalhe, setDetalhe] = useState<SolicitacaoDetalheDto | null>(null);
  const [responsaveis, setResponsaveis] = useState<SolicitacaoResponsavelDto[]>(
    [],
  );
  const [servicos, setServicos] = useState<ServicoExecutadoDto[]>([]);
  const [comentarios, setComentarios] = useState<ComentarioDto[]>([]);
  const [novoComentario, setNovoComentario] = useState('');
  const [comentarioInterno, setComentarioInterno] = useState(false);
  const [sugestoesMateriais, setSugestoesMateriais] = useState<
    MaterialSugestaoDto[]
  >([]);
  const [categorias, setCategorias] = useState<CategoriaDto[]>([]);
  const [prioridades, setPrioridades] = useState<PrioridadeDto[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoUnidadeDto[]>([]);

  const [triCatId, setTriCatId] = useState('');
  const [triPrioId, setTriPrioId] = useState('');
  const [triRespId, setTriRespId] = useState('');
  const [justificativa, setJustificativa] = useState('');

  // Formulário de Execução Técnica (T09)
  const [diagnostico, setDiagnostico] = useState('');
  const [solucao, setSolucao] = useState('');
  const [causa, setCausa] = useState('');
  const [tempoMin, setTempoMin] = useState('');
  const [materiaisDraft, setMateriaisDraft] = useState<MaterialDraftRow[]>([]);
  const [execMedia, setExecMedia] = useState<SelectedMediaItem[]>([]);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);

  const draftKey = id ? `manutix_exec_draft_${id}` : null;

  useEffect(() => {
    if (!draftKey || typeof window === 'undefined') return;
    const saved = window.localStorage.getItem(draftKey);
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as {
        diagnostico?: string;
        solucao?: string;
        causa?: string;
        tempoMin?: string;
        materiaisDraft?: MaterialDraftRow[];
      };
      if (parsed.diagnostico) setDiagnostico(parsed.diagnostico);
      if (parsed.solucao) setSolucao(parsed.solucao);
      if (parsed.causa) setCausa(parsed.causa);
      if (parsed.tempoMin) setTempoMin(parsed.tempoMin);
      if (Array.isArray(parsed.materiaisDraft)) {
        setMateriaisDraft(parsed.materiaisDraft);
      }
    } catch {
      // ignora rascunho corrompido
    }
  }, [draftKey]);

  useEffect(() => {
    if (!draftKey || typeof window === 'undefined') return;
    if (!diagnostico && !solucao && !causa && materiaisDraft.length === 0) {
      return;
    }
    window.localStorage.setItem(
      draftKey,
      JSON.stringify({
        diagnostico,
        solucao,
        causa,
        tempoMin,
        materiaisDraft,
      }),
    );
  }, [draftKey, diagnostico, solucao, causa, tempoMin, materiaisDraft]);

  const loadDetail = useCallback(async () => {
    if (!id || !profile) {
      setFetching(false);
      return;
    }
    setFetching(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: row, error: rowErr } = await supabase
        .from('solicitacoes')
        .select(
          '*, setores(nome), locais(nome), categorias(nome), prioridades(codigo)',
        )
        .eq('id', id)
        .maybeSingle();

      if (rowErr) {
        setError(rowErr.message);
        return;
      }
      if (!row) {
        setError('Solicitação não encontrada ou sem permissão de acesso.');
        return;
      }

      const unidadeId = String(row.unidade_id);

      const [
        { data: anexosRows },
        { data: histRows },
        { data: respRows },
        { data: servRows },
        { data: matRows },
        { data: comRows },
      ] = await Promise.all([
        supabase
          .from('anexos')
          .select('*')
          .eq('solicitacao_id', id)
          .order('criado_em', { ascending: true }),
        supabase
          .from('historico_status')
          .select('*, usuarios!historico_status_alterado_por_id_fkey(nome)')
          .eq('solicitacao_id', id)
          .order('criado_em', { ascending: true }),
        supabase
          .from('solicitacao_responsaveis')
          .select(
            '*, tecnico:usuarios!solicitacao_responsaveis_tecnico_id_fkey(nome, sn)',
          )
          .eq('solicitacao_id', id)
          .order('atribuido_em', { ascending: false }),
        supabase
          .from('servicos_executados')
          .select(
            '*, tecnico:usuarios!servicos_executados_tecnico_id_fkey(nome, sn)',
          )
          .eq('solicitacao_id', id)
          .order('criado_em', { ascending: false }),
        supabase
          .from('materiais_utilizados')
          .select('*')
          .eq('solicitacao_id', id)
          .order('criado_em', { ascending: true }),
        supabase
          .from('comentarios')
          .select('*, autor:usuarios!comentarios_autor_id_fkey(nome, sn)')
          .eq('solicitacao_id', id)
          .order('criado_em', { ascending: true }),
      ]);

      setComentarios(
        (comRows ?? []).map((c: Record<string, unknown>) => {
          const autor = (
            Array.isArray(c.autor) ? c.autor[0] : c.autor
          ) as Record<string, unknown> | undefined;
          return {
            id: String(c.id),
            solicitacaoId: String(c.solicitacao_id),
            autorId: String(c.autor_id),
            autorNome: autor ? String(autor.nome ?? '') : undefined,
            autorSn: autor ? String(autor.sn ?? '') : undefined,
            mensagem: String(c.mensagem),
            interno: Boolean(c.interno),
            criadoEm: String(c.criado_em),
          };
        }),
      );

      if (isManutencao) {
        const { data: sugData } = await supabase.rpc(
          'sugerir_materiais_unidade',
          { p_unidade_id: unidadeId, p_q: '' },
        );
        setSugestoesMateriais(
          (sugData ?? []).map((s: Record<string, unknown>) => ({
            descricaoMaterial: String(s.descricao_material),
            unidadeMedida: s.unidade_medida as MaterialUnit,
            usos: Number(s.usos ?? 0),
          })),
        );
      }

      if (isGestor) {
        const [cRes, pRes, tRes] = await Promise.all([
          supabase
            .from('categorias')
            .select('*')
            .eq('ativo', true)
            .or(`unidade_id.is.null,unidade_id.eq.${unidadeId}`)
            .order('nome'),
          supabase.from('prioridades').select('*').order('nivel_peso'),
          supabase
            .from('usuario_perfis_unidade')
            .select(
              'perfis!inner(codigo), usuarios!inner(id, sn, nome, email, ativo)',
            )
            .eq('unidade_id', unidadeId)
            .eq('ativo', true)
            .in('perfis.codigo', ['MANUTENCAO', 'GESTOR']),
        ]);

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
        const tecMap = new Map<string, TecnicoUnidadeDto>();
        for (const tRow of tRes.data ?? []) {
          const r = tRow as Record<string, unknown>;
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
      }

      const anexos: AnexoDto[] = await Promise.all(
        (anexosRows ?? []).map(async (a: Record<string, unknown>) => {
          const chave = String(a.chave_storage);
          const { data: signed } = await supabase.storage
            .from('solicitacoes-midia')
            .createSignedUrl(chave, 900);
          return {
            id: String(a.id),
            solicitacaoId: String(a.solicitacao_id),
            enviadoPorId: String(a.enviado_por_id),
            contexto: a.contexto as AnexoContexto,
            tipoArquivo: a.tipo_arquivo as TipoArquivo,
            chaveStorage: chave,
            nomeOriginal: String(a.nome_original),
            mimeType: String(a.mime_type),
            tamanhoBytes: Number(a.tamanho_bytes),
            larguraPx: (a.largura_px as number | null) ?? null,
            alturaPx: (a.altura_px as number | null) ?? null,
            duracaoSegundos: (a.duracao_segundos as number | null) ?? null,
            signedUrl: signed?.signedUrl ?? null,
            criadoEm: String(a.criado_em),
          };
        }),
      );

      const historico: HistoricoStatusDto[] = (histRows ?? []).map(
        (h: Record<string, unknown>) => {
          const uObj = (
            Array.isArray(h.usuarios) ? h.usuarios[0] : h.usuarios
          ) as Record<string, unknown> | undefined;
          return {
            id: String(h.id),
            solicitacaoId: String(h.solicitacao_id),
            statusAnterior: (h.status_anterior as RequestStatus | null) ?? null,
            statusNovo: h.status_novo as RequestStatus,
            alteradoPorId: String(h.alterado_por_id),
            alteradoPorNome: uObj ? String(uObj.nome ?? '') : undefined,
            observacaoJustificativa:
              (h.observacao_justificativa as string | null) ?? null,
            criadoEm: String(h.criado_em),
          };
        },
      );

      setResponsaveis(
        (respRows ?? []).map((r: Record<string, unknown>) => {
          const tec = (
            Array.isArray(r.tecnico) ? r.tecnico[0] : r.tecnico
          ) as Record<string, unknown> | undefined;
          return {
            id: String(r.id),
            solicitacaoId: String(r.solicitacao_id),
            tecnicoId: String(r.tecnico_id),
            tecnicoNome: tec ? String(tec.nome ?? '') : undefined,
            tecnicoSn: tec ? String(tec.sn ?? '') : undefined,
            atribuidoPorId: String(r.atribuido_por_id),
            papel: r.papel as 'RESPONSAVEL_PRINCIPAL' | 'APOIO',
            ativo: Boolean(r.ativo),
            atribuidoEm: String(r.atribuido_em),
            encerradoEm: (r.encerrado_em as string | null) ?? null,
            motivoTroca: (r.motivo_troca as string | null) ?? null,
          };
        }),
      );

      const materiaisAll = (matRows ?? []).map((m: Record<string, unknown>) => ({
        id: String(m.id),
        servicoExecutadoId: String(m.servico_executado_id),
        solicitacaoId: String(m.solicitacao_id),
        descricaoMaterial: String(m.descricao_material),
        quantidade: Number(m.quantidade),
        unidadeMedida: m.unidade_medida as MaterialUnit,
        codigoInterno: (m.codigo_interno as string | null) ?? null,
        observacao: (m.observacao as string | null) ?? null,
        criadoEm: String(m.criado_em),
      }));

      setServicos(
        (servRows ?? []).map((s: Record<string, unknown>) => {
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
            tempoEfetivoMinutos:
              (s.tempo_efetivo_minutos as number | null) ?? null,
            observacoesFinais: (s.observacoes_finais as string | null) ?? null,
            materiais: materiaisAll.filter(
              (m) => m.servicoExecutadoId === String(s.id),
            ),
            criadoEm: String(s.criado_em),
          };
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

      const parsedDetalhe: SolicitacaoDetalheDto = {
        id: String(row.id),
        protocolo: String(row.protocolo),
        unidadeId,
        setorId: String(row.setor_id),
        setorNome: setor ? String(setor.nome ?? '') : undefined,
        localId: String(row.local_id),
        localNome: local ? String(local.nome ?? '') : undefined,
        categoriaId: (row.categoria_id as string | null) ?? null,
        categoriaNome: cat ? String(cat.nome ?? '') : null,
        prioridadeId: (row.prioridade_id as string | null) ?? null,
        prioridadeCodigo: prio ? (prio.codigo as PriorityCode) : null,
        solicitanteId: String(row.solicitante_id),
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
        historico,
      };
      setDetalhe(parsedDetalhe);
      setTriCatId(parsedDetalhe.categoriaId ?? '');
      setTriPrioId(parsedDetalhe.prioridadeId ?? '');
      setTriRespId(parsedDetalhe.responsavelAtualId ?? '');
    } finally {
      setFetching(false);
    }
  }, [id, profile, isGestor, isManutencao]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const allowedTransitions = useMemo(() => {
    if (!detalhe || !profile) return [];
    return getAllowedNextStatuses({
      from: detalhe.status,
      roles: rolesInSelectedUnit,
      isOwner: detalhe.solicitanteId === profile.id,
    }).filter((opt) => opt.status !== 'CONCLUIDA');
  }, [detalhe, profile, rolesInSelectedUnit]);

  const handleSaveTriagem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detalhe) return;
    setActionError(null);
    setActionMsg(null);
    setBusy(true);
    try {
      const shouldAdvance =
        detalhe.status === 'ABERTA' && Boolean(triRespId);

      const { error: rpcErr } = await getSupabaseBrowserClient().rpc(
        'atualizar_triagem_solicitacao',
        {
          p_solicitacao_id: detalhe.id,
          p_categoria_id: triCatId || null,
          p_prioridade_id: triPrioId || null,
          p_responsavel_id: triRespId || null,
          p_status_novo: shouldAdvance ? 'AGUARDANDO_ATENDIMENTO' : null,
          p_status_esperado: detalhe.status,
        },
      );
      if (rpcErr) {
        setActionError(rpcErr.message);
        return;
      }
      setActionMsg('Triagem atualizada com sucesso.');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = async (
    statusNovo: RequestStatus,
    requiresJustification: boolean,
  ) => {
    if (!detalhe) return;
    setActionError(null);
    setActionMsg(null);

    if (requiresJustification && justificativa.trim().length < 3) {
      setActionError(
        'Informe uma justificativa (mínimo 3 caracteres) antes de confirmar esta ação.',
      );
      return;
    }

    setBusy(true);
    try {
      const { error: rpcErr } = await getSupabaseBrowserClient().rpc(
        'transicionar_solicitacao',
        {
          p_solicitacao_id: detalhe.id,
          p_status_novo: statusNovo,
          p_justificativa: justificativa.trim() || null,
          p_status_esperado: detalhe.status,
        },
      );
      if (rpcErr) {
        setActionError(rpcErr.message);
        return;
      }
      setJustificativa('');
      setActionMsg('Status atualizado com sucesso.');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleAssumir = async () => {
    if (!detalhe) return;
    setActionError(null);
    setActionMsg(null);
    setBusy(true);
    try {
      const { error: rpcErr } = await getSupabaseBrowserClient().rpc(
        'assumir_solicitacao',
        {
          p_solicitacao_id: detalhe.id,
          p_iniciar_execucao: true,
        },
      );
      if (rpcErr) {
        setActionError(rpcErr.message);
        return;
      }
      setActionMsg('Você assumiu este chamado e iniciou a execução.');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleConcluir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detalhe || !profile) return;
    setActionError(null);
    setActionMsg(null);

    const parsed = ConcluirSolicitacaoSchema.safeParse({
      diagnosticoTecnico: diagnostico,
      solucaoAplicada: solucao,
      causaIdentificada: causa || null,
      tempoEfetivoMinutos: tempoMin ? Number(tempoMin) : null,
      materiais: materiaisDraft.map((m) => ({
        descricaoMaterial: m.descricaoMaterial,
        quantidade: Number(m.quantidade),
        unidadeMedida: m.unidadeMedida,
      })),
      statusEsperado: detalhe.status,
    });

    if (!parsed.success) {
      setActionError(
        parsed.error.issues[0]?.message ?? 'Verifique os campos técnicos.',
      );
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: res, error: rpcErr } = await supabase.rpc(
        'concluir_solicitacao',
        {
          p_solicitacao_id: detalhe.id,
          p_diagnostico_tecnico: parsed.data.diagnosticoTecnico,
          p_solucao_aplicada: parsed.data.solucaoAplicada,
          p_causa_identificada: parsed.data.causaIdentificada ?? null,
          p_tempo_efetivo_minutos: parsed.data.tempoEfetivoMinutos ?? null,
          p_materiais: parsed.data.materiais,
          p_status_esperado: detalhe.status,
        },
      );

      if (rpcErr || !res) {
        setActionError(rpcErr?.message ?? 'Erro ao concluir solicitação.');
        return;
      }

      const servicoId = String(
        (res as Record<string, unknown>).servico_executado_id ?? '',
      );

      for (const item of execMedia) {
        const ext = item.file.name.split('.').pop()?.toLowerCase() || 'bin';
        const chaveStorage = `unidades/${detalhe.unidadeId}/solicitacoes/${detalhe.id}/${crypto.randomUUID()}.${ext}`;

        const { error: upErr } = await supabase.storage
          .from('solicitacoes-midia')
          .upload(chaveStorage, item.file, {
            contentType: item.mimeType,
            upsert: false,
          });
        if (upErr) {
          setActionError(`Erro ao enviar evidência: ${upErr.message}`);
          return;
        }

        await supabase.from('anexos').insert({
          solicitacao_id: detalhe.id,
          servico_executado_id: servicoId || null,
          enviado_por_id: profile.id,
          contexto: 'EXECUCAO_EVIDENCIA',
          tipo_arquivo: item.kind,
          chave_storage: chaveStorage,
          nome_original: item.file.name,
          mime_type: item.mimeType,
          tamanho_bytes: item.tamanhoBytes,
          largura_px: item.larguraPx ?? null,
          altura_px: item.alturaPx ?? null,
          duracao_segundos: item.duracaoSegundos ?? null,
        });
      }

      if (draftKey && typeof window !== 'undefined') {
        window.localStorage.removeItem(draftKey);
      }
      setDiagnostico('');
      setSolucao('');
      setCausa('');
      setTempoMin('');
      setMateriaisDraft([]);
      setExecMedia([]);
      setActionMsg('Serviço concluído e documentado com sucesso!');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  if (loading || fetching) {
    return <Card>Carregando solicitação...</Card>;
  }

  if (!profile) {
    return (
      <Card className="space-y-4">
        <CardTitle>Faça login para visualizar</CardTitle>
        <Link href="/login/">
          <Button>Entrar</Button>
        </Link>
      </Card>
    );
  }

  if (error || !detalhe) {
    return (
      <Card className="space-y-4">
        <CardTitle>Não foi possível abrir a solicitação</CardTitle>
        <CardDescription>{error ?? 'Identificador ausente.'}</CardDescription>
        <Link href="/solicitacoes/">
          <Button variant="outline">Voltar para Minhas Solicitações</Button>
        </Link>
      </Card>
    );
  }

  const anexosAbertura = detalhe.anexos.filter(
    (a) => a.contexto !== 'EXECUCAO_EVIDENCIA',
  );
  const anexosExecucao = detalhe.anexos.filter(
    (a) => a.contexto === 'EXECUCAO_EVIDENCIA',
  );

  const canAssume =
    isManutencao &&
    !detalhe.responsavelAtualId &&
    ['ABERTA', 'EM_ANALISE', 'AGUARDANDO_ATENDIMENTO', 'REABERTA'].includes(
      detalhe.status,
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href={
            isGestor
              ? '/gestao/solicitacoes/'
              : isManutencao
                ? '/manutencao/'
                : '/solicitacoes/'
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-action hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar</span>
        </Link>
        <span className="font-mono text-sm font-bold text-navy">
          {detalhe.protocolo}
        </span>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={detalhe.status} />
          {detalhe.prioridadeCodigo && (
            <PriorityBadge priority={detalhe.prioridadeCodigo} />
          )}
          {detalhe.categoriaNome && (
            <span className="rounded-full border border-border bg-canvas px-2.5 py-1 text-xs font-semibold text-navy">
              {detalhe.categoriaNome}
            </span>
          )}
          {detalhe.reabertaContagem > 0 && (
            <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
              Reaberta {detalhe.reabertaContagem}x
            </span>
          )}
        </div>

        <div>
          <h2 className="text-lg font-bold text-navy">{detalhe.titulo}</h2>
          <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
            {detalhe.descricao}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-action" />
            {[detalhe.setorNome, detalhe.localNome, detalhe.complementoLocal]
              .filter(Boolean)
              .join(' · ')}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            Aberta em {new Date(detalhe.abertoEm).toLocaleString('pt-BR')}
          </span>
        </div>

        {canAssume && (
          <Button
            variant="primary"
            fullWidth
            disabled={busy}
            onClick={() => void handleAssumir()}
          >
            <Hand className="h-4 w-4" />
            <span>Assumir e Iniciar Atendimento</span>
          </Button>
        )}
      </Card>

      {/* Registro Técnico & Conclusão (T09) */}
      {isManutencao && detalhe.status === 'EM_EXECUCAO' && (
        <Card className="space-y-4 border-amber-300">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-amber-brand" />
            <CardTitle>Registro Técnico &amp; Conclusão do Serviço</CardTitle>
          </div>

          <form onSubmit={(e) => void handleConcluir(e)} className="space-y-4">
            <div className="space-y-1">
              <label
                htmlFor="tec-diag"
                className="block text-sm font-semibold text-navy"
              >
                Diagnóstico técnico *
              </label>
              <textarea
                id="tec-diag"
                required
                minLength={5}
                rows={3}
                value={diagnostico}
                onChange={(e) => setDiagnostico(e.target.value)}
                placeholder="Descreva a causa raiz encontrada na inspeção..."
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="tec-sol"
                className="block text-sm font-semibold text-navy"
              >
                Solução aplicada *
              </label>
              <textarea
                id="tec-sol"
                required
                minLength={5}
                rows={3}
                value={solucao}
                onChange={(e) => setSolucao(e.target.value)}
                placeholder="Descreva o reparo executado e testes realizados..."
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={causa}
                onChange={(e) => setCausa(e.target.value)}
                placeholder="Causa (ex.: desgaste natural, falha elétrica)"
                className="min-h-[44px] rounded-xl border border-border bg-surface px-3 text-sm"
              />
              <input
                type="number"
                min={1}
                value={tempoMin}
                onChange={(e) => setTempoMin(e.target.value)}
                placeholder="Tempo efetivo em minutos (opcional)"
                className="min-h-[44px] rounded-xl border border-border bg-surface px-3 text-sm"
              />
            </div>

            {/* Materiais Utilizados (D6: Entrada livre + autocomplete) */}
            <div className="space-y-2 rounded-xl border border-border bg-canvas p-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
                  <Package className="h-4 w-4 text-action" />
                  Materiais utilizados
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMateriaisDraft((prev) => [
                      ...prev,
                      {
                        descricaoMaterial: '',
                        quantidade: '1',
                        unidadeMedida: 'UN',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 text-xs font-semibold text-action shadow-sm"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar item</span>
                </button>
              </div>

              <datalist id="manutix-materiais-sugestoes">
                {sugestoesMateriais.map((s) => (
                  <option
                    key={`${s.descricaoMaterial}-${s.unidadeMedida}`}
                    value={s.descricaoMaterial}
                  />
                ))}
              </datalist>

              {materiaisDraft.map((mat, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    list="manutix-materiais-sugestoes"
                    required
                    placeholder="Material (digite ou escolha)"
                    value={mat.descricaoMaterial}
                    onChange={(e) =>
                      setMateriaisDraft((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, descricaoMaterial: e.target.value }
                            : row,
                        ),
                      )
                    }
                    className="col-span-6 min-h-[40px] rounded-lg border border-border bg-surface px-2.5 text-xs sm:col-span-7"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={mat.quantidade}
                    onChange={(e) =>
                      setMateriaisDraft((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, quantidade: e.target.value } : row,
                        ),
                      )
                    }
                    className="col-span-3 min-h-[40px] rounded-lg border border-border bg-surface px-2 text-xs sm:col-span-2"
                  />
                  <select
                    value={mat.unidadeMedida}
                    onChange={(e) =>
                      setMateriaisDraft((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? {
                                ...row,
                                unidadeMedida: e.target.value as MaterialUnit,
                              }
                            : row,
                        ),
                      )
                    }
                    className="col-span-2 min-h-[40px] rounded-lg border border-border bg-surface px-1 text-xs"
                  >
                    {MATERIAL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label="Remover material"
                    onClick={() =>
                      setMateriaisDraft((prev) =>
                        prev.filter((_, i) => i !== idx),
                      )
                    }
                    className="col-span-1 flex items-center justify-center text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <MediaPicker
              items={execMedia}
              onChange={setExecMedia}
              disabled={busy}
            />

            <Button type="submit" fullWidth disabled={busy}>
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {busy
                  ? 'Finalizando...'
                  : 'Finalizar e Concluir Serviço'}
              </span>
            </Button>
          </form>
        </Card>
      )}

      {/* Triagem do Gestor (T12) */}
      {isGestor && (
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-action" />
            <CardTitle>Triagem e Atribuição (Gestor)</CardTitle>
          </div>
          <form
            onSubmit={(e) => void handleSaveTriagem(e)}
            className="grid gap-3 sm:grid-cols-4"
          >
            <select
              aria-label="Categoria"
              value={triCatId}
              onChange={(e) => setTriCatId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>

            <select
              aria-label="Prioridade"
              value={triPrioId}
              onChange={(e) => setTriPrioId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Prioridade...</option>
              {prioridades.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>

            <select
              aria-label="Responsável Técnico"
              value={triRespId}
              onChange={(e) => setTriRespId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Não atribuído</option>
              {tecnicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} (SN {t.sn})
                </option>
              ))}
            </select>

            <Button type="submit" disabled={busy}>
              Salvar Triagem
            </Button>
          </form>
        </Card>
      )}

      {/* Ações da Máquina de Estados */}
      {allowedTransitions.length > 0 && (
        <Card className="space-y-3">
          <CardTitle>Ações de Fluxo</CardTitle>
          <input
            type="text"
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            placeholder="Justificativa / observação (obrigatória para Cancelar, Aguardando Material ou Reabrir)"
            className="min-h-[44px] w-full rounded-xl border border-border bg-surface px-3.5 text-sm"
          />

          {actionError && (
            <p className="text-sm font-medium text-red-700">{actionError}</p>
          )}
          {actionMsg && (
            <p className="text-sm font-medium text-emerald-700">{actionMsg}</p>
          )}

          <div className="flex flex-wrap gap-2">
            {allowedTransitions.map((opt) => (
              <Button
                key={opt.status}
                variant={
                  opt.status === 'CANCELADA' || opt.status === 'REABERTA'
                    ? 'amber'
                    : 'outline'
                }
                disabled={busy}
                onClick={() =>
                  void handleTransition(opt.status, opt.requiresJustification)
                }
              >
                {opt.status === 'REABERTA'
                  ? 'Reabrir Solicitação'
                  : `Mover para: ${opt.label}`}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Mensagens fora do card de fluxo quando concluída sem transições extras */}
      {allowedTransitions.length === 0 && (actionError || actionMsg) && (
        <Card>
          {actionError && (
            <p className="text-sm font-medium text-red-700">{actionError}</p>
          )}
          {actionMsg && (
            <p className="text-sm font-medium text-emerald-700">{actionMsg}</p>
          )}
        </Card>
      )}

      {/* Resolução & Serviços Executados (Ciclos preservados) */}
      {servicos.length > 0 && (
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-status-success" />
            <CardTitle>Resolução &amp; Serviços Executados</CardTitle>
          </div>
          <div className="space-y-4">
            {servicos.map((s, idx) => (
              <div
                key={s.id}
                className="space-y-2 rounded-xl border border-border bg-canvas p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-navy">
                    Atendimento #{servicos.length - idx} · {s.tecnicoNome}{' '}
                    {s.tecnicoSn ? `(SN ${s.tecnicoSn})` : ''}
                  </span>
                  {s.finalizadoEm && (
                    <span>
                      Concluído em{' '}
                      {new Date(s.finalizadoEm).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>
                <p>
                  <strong>Diagnóstico:</strong> {s.diagnosticoTecnico}
                </p>
                <p>
                  <strong>Solução aplicada:</strong> {s.solucaoAplicada}
                </p>
                {s.materiais.length > 0 && (
                  <div className="pt-1">
                    <p className="text-xs font-semibold text-slate-600">
                      Materiais utilizados:
                    </p>
                    <ul className="mt-1 list-disc pl-5 text-xs text-slate-700">
                      {s.materiais.map((m) => (
                        <li key={m.id}>
                          {m.descricaoMaterial} — {m.quantidade}{' '}
                          {m.unidadeMedida}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>

          {anexosExecucao.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Evidências do serviço realizado
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {anexosExecucao.map((anexo) => (
                  <div
                    key={anexo.id}
                    className="overflow-hidden rounded-xl border border-border bg-canvas"
                  >
                    {anexo.signedUrl ? (
                      anexo.tipoArquivo === 'IMAGEM' ? (
                        <a
                          href={anexo.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={anexo.signedUrl}
                            alt={anexo.nomeOriginal}
                            className="h-48 w-full object-cover"
                          />
                        </a>
                      ) : (
                        <video
                          src={anexo.signedUrl}
                          controls
                          playsInline
                          className="h-48 w-full bg-black"
                        />
                      )
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {anexosAbertura.length > 0 && (
        <Card className="space-y-3">
          <CardTitle>Evidências da Abertura</CardTitle>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {anexosAbertura.map((anexo) => (
              <div
                key={anexo.id}
                className="overflow-hidden rounded-xl border border-border bg-canvas"
              >
                {anexo.signedUrl ? (
                  anexo.tipoArquivo === 'IMAGEM' ? (
                    <a
                      href={anexo.signedUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={anexo.signedUrl}
                        alt={anexo.nomeOriginal}
                        className="h-52 w-full object-cover"
                      />
                    </a>
                  ) : (
                    <video
                      src={anexo.signedUrl}
                      controls
                      playsInline
                      className="h-52 w-full bg-black"
                    />
                  )
                ) : (
                  <div className="flex h-32 items-center justify-center text-xs text-slate-500">
                    Mídia indisponível
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {responsaveis.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-action" />
            <CardTitle>Histórico de Responsáveis</CardTitle>
          </div>
          <ul className="space-y-2 text-sm">
            {responsaveis.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5"
              >
                <div>
                  <p className="font-semibold text-navy">
                    {r.tecnicoNome}{' '}
                    {r.tecnicoSn ? (
                      <span className="font-mono text-xs text-slate-500">
                        (SN {r.tecnicoSn})
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-slate-500">
                    Atribuído em{' '}
                    {new Date(r.atribuidoEm).toLocaleString('pt-BR')}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {r.ativo ? 'Atual' : 'Encerrado'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-action" />
          <CardTitle>Comentários e Atualizações</CardTitle>
        </div>

        {comentarios.length === 0 ? (
          <p className="text-xs text-slate-500">
            Nenhum comentário registrado ainda.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {comentarios.map((c) => (
              <li
                key={c.id}
                className={`rounded-xl border p-3.5 text-sm ${
                  c.interno
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-border bg-canvas'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-navy">
                    {c.autorNome}{' '}
                    {c.autorSn ? (
                      <span className="font-mono text-slate-500">
                        (SN {c.autorSn})
                      </span>
                    ) : null}
                  </span>
                  <div className="flex items-center gap-2">
                    {c.interno && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                        <Lock className="h-3 w-3" />
                        Nota Interna — Equipe
                      </span>
                    )}
                    <span className="text-slate-500">
                      {new Date(c.criadoEm).toLocaleString('pt-BR')}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-slate-800">
                  {c.mensagem}
                </p>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!detalhe || !profile) return;
            const parsed = ComentarioCreateSchema.safeParse({
              mensagem: novoComentario,
              interno: isManutencao ? comentarioInterno : false,
            });
            if (!parsed.success) {
              setActionError(
                parsed.error.issues[0]?.message ?? 'Comentário inválido.',
              );
              return;
            }
            setBusy(true);
            setActionError(null);
            void getSupabaseBrowserClient()
              .from('comentarios')
              .insert({
                solicitacao_id: detalhe.id,
                autor_id: profile.id,
                mensagem: parsed.data.mensagem,
                interno: parsed.data.interno,
              })
              .then(async ({ error: cErr }) => {
                setBusy(false);
                if (cErr) {
                  setActionError(cErr.message);
                  return;
                }
                setNovoComentario('');
                setComentarioInterno(false);
                await loadDetail();
              });
          }}
          className="space-y-3 border-t border-border pt-3"
        >
          <textarea
            rows={2}
            value={novoComentario}
            onChange={(e) => setNovoComentario(e.target.value)}
            placeholder="Escreva um comentário ou atualização..."
            className="w-full rounded-xl border border-border bg-surface p-3 text-sm"
          />
          {isManutencao && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-900">
              <input
                type="checkbox"
                checked={comentarioInterno}
                onChange={(e) => setComentarioInterno(e.target.checked)}
              />
              <span>Nota interna (invisível ao solicitante)</span>
            </label>
          )}
          <Button type="submit" variant="outline" disabled={busy}>
            <Send className="h-4 w-4" />
            <span>Enviar Comentário</span>
          </Button>
        </form>
      </Card>

      <Card className="space-y-4">
        <CardTitle>Linha do Tempo de Auditoria</CardTitle>
        <ol className="space-y-3 border-l-2 border-border pl-4">
          {detalhe.historico.map((h) => (
            <li key={h.id} className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={h.statusNovo} />
                <span className="text-xs text-slate-500">
                  {new Date(h.criadoEm).toLocaleString('pt-BR')}
                </span>
              </div>
              {h.observacaoJustificativa && (
                <p className="text-sm text-slate-700">
                  {h.observacaoJustificativa}
                </p>
              )}
              {h.alteradoPorNome && (
                <p className="text-xs text-slate-500">
                  Por {h.alteradoPorNome}
                </p>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

export default function SolicitacaoDetalhePage() {
  return (
    <AppShell
      title="Detalhe da Solicitação"
      subtitle="Acompanhe evidências, execução técnica e histórico completo"
    >
      <Suspense fallback={<Card>Carregando...</Card>}>
        <SolicitacaoDetalheContent />
      </Suspense>
    </AppShell>
  );
}
