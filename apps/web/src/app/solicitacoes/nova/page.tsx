'use client';

import {
  SolicitacaoCreateSchema,
  type CategoriaDto,
  type LocalAbertasAlertDto,
  type LocalDto,
  type SetorDto,
} from '@manutix/shared';
import { AlertTriangle, Send } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { MediaPicker } from '@/components/media-picker';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import type { SelectedMediaItem } from '@/lib/media';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function NovaSolicitacaoPage() {
  const router = useRouter();
  const { profile, selectedUnidadeId, loading } = useAuth();

  const [setores, setSetores] = useState<SetorDto[]>([]);
  const [locais, setLocais] = useState<LocalDto[]>([]);
  const [categorias, setCategorias] = useState<CategoriaDto[]>([]);

  const [setorId, setSetorId] = useState('');
  const [localId, setLocalId] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [complementoLocal, setComplementoLocal] = useState('');
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [mediaItems, setMediaItems] = useState<SelectedMediaItem[]>([]);

  const [localAlert, setLocalAlert] = useState<LocalAbertasAlertDto | null>(
    null,
  );
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedUnidadeId || !profile) return;
    const supabase = getSupabaseBrowserClient();

    void Promise.all([
      supabase
        .from('setores')
        .select('*')
        .eq('unidade_id', selectedUnidadeId)
        .eq('ativo', true)
        .order('nome'),
      supabase
        .from('locais')
        .select('*')
        .eq('unidade_id', selectedUnidadeId)
        .eq('ativo', true)
        .order('nome'),
      supabase
        .from('categorias')
        .select('*')
        .eq('ativo', true)
        .or(`unidade_id.is.null,unidade_id.eq.${selectedUnidadeId}`)
        .order('nome'),
    ]).then(([sRes, lRes, cRes]) => {
      const sList: SetorDto[] = (sRes.data ?? []).map(
        (r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: String(r.unidade_id),
          nome: String(r.nome),
          sigla: (r.sigla as string | null) ?? null,
          descricao: (r.descricao as string | null) ?? null,
          ativo: Boolean(r.ativo),
        }),
      );
      setSetores(sList);
      if (sList[0]) {
        setSetorId((prev) => prev || sList[0]!.id);
      }

      const lList: LocalDto[] = (lRes.data ?? []).map(
        (r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: String(r.unidade_id),
          setorId: String(r.setor_id),
          nome: String(r.nome),
          blocoPredio: (r.bloco_predio as string | null) ?? null,
          andar: (r.andar as string | null) ?? null,
          pontoReferencia: (r.ponto_referencia as string | null) ?? null,
          codigoEtiquetaQr: (r.codigo_etiqueta_qr as string | null) ?? null,
          ativo: Boolean(r.ativo),
        }),
      );
      setLocais(lList);

      const cList: CategoriaDto[] = (cRes.data ?? []).map(
        (r: Record<string, unknown>) => ({
          id: String(r.id),
          unidadeId: (r.unidade_id as string | null) ?? null,
          nome: String(r.nome),
          descricao: (r.descricao as string | null) ?? null,
          icone: (r.icone as string | null) ?? null,
          corHex: String(r.cor_hex ?? '#2563EB'),
          slaAtendimentoHoras:
            (r.sla_atendimento_horas as number | null) ?? null,
          slaResolucaoHoras: (r.sla_resolucao_horas as number | null) ?? null,
          ativo: Boolean(r.ativo),
        }),
      );
      setCategorias(cList);
    });
  }, [selectedUnidadeId, profile]);

  const filteredLocais = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return locais.filter((l) => {
      if (setorId && l.setorId !== setorId) return false;
      if (!q) return true;
      return (
        l.nome.toLowerCase().includes(q) ||
        (l.blocoPredio ?? '').toLowerCase().includes(q)
      );
    });
  }, [locais, setorId, localSearch]);

  useEffect(() => {
    if (!localId) {
      setLocalAlert(null);
      return;
    }
    void getSupabaseBrowserClient()
      .rpc('contar_solicitacoes_abertas_local', { p_local_id: localId })
      .then(({ data }) => {
        if (data && typeof data === 'object') {
          const obj = data as Record<string, unknown>;
          setLocalAlert({
            totalAbertas: Number(obj.total_abertas ?? 0),
            categorias: Array.isArray(obj.categorias)
              ? (obj.categorias as string[])
              : [],
          });
        }
      });
  }, [localId]);

  if (loading) {
    return (
      <AppShell title="Nova Solicitação">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!profile || !selectedUnidadeId) {
    return (
      <AppShell title="Nova Solicitação">
        <Card className="space-y-4">
          <CardTitle>Acesso necessário</CardTitle>
          <CardDescription>
            Faça login para registrar uma solicitação de manutenção.
          </CardDescription>
          <Link href="/login/">
            <Button>Entrar</Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = SolicitacaoCreateSchema.safeParse({
      unidadeId: selectedUnidadeId,
      setorId,
      localId,
      categoriaId: categoriaId || null,
      titulo,
      descricao,
      complementoLocal: complementoLocal || null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Verifique os campos.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      setProgressMsg('Registrando solicitação...');

      const { data: defaultPrio } = await supabase
        .from('prioridades')
        .select('id')
        .eq('padrao_abertura', true)
        .eq('ativo', true)
        .maybeSingle();

      const { data: created, error: insertErr } = await supabase
        .from('solicitacoes')
        .insert({
          unidade_id: parsed.data.unidadeId,
          setor_id: parsed.data.setorId,
          local_id: parsed.data.localId,
          solicitante_id: profile.id,
          categoria_id: parsed.data.categoriaId ?? null,
          prioridade_id: defaultPrio?.id ?? null,
          titulo: parsed.data.titulo,
          descricao: parsed.data.descricao,
          complemento_local: parsed.data.complementoLocal ?? null,
        })
        .select('id')
        .single();

      if (insertErr || !created) {
        setError(insertErr?.message ?? 'Erro ao criar solicitação.');
        return;
      }

      const solicitacaoId = String(created.id);

      for (let i = 0; i < mediaItems.length; i += 1) {
        const item = mediaItems[i]!;
        setProgressMsg(
          `Enviando evidência ${i + 1} de ${mediaItems.length}...`,
        );

        const ext = item.file.name.split('.').pop()?.toLowerCase() || 'bin';
        const chaveStorage = `unidades/${selectedUnidadeId}/solicitacoes/${solicitacaoId}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('solicitacoes-midia')
          .upload(chaveStorage, item.file, {
            contentType: item.mimeType,
            upsert: false,
          });

        if (uploadErr) {
          setError(`Erro no envio de mídia: ${uploadErr.message}`);
          return;
        }

        const { error: anexoErr } = await supabase.from('anexos').insert({
          solicitacao_id: solicitacaoId,
          enviado_por_id: profile.id,
          contexto: 'ABERTURA',
          tipo_arquivo: item.kind,
          chave_storage: chaveStorage,
          nome_original: item.file.name,
          mime_type: item.mimeType,
          tamanho_bytes: item.tamanhoBytes,
          largura_px: item.larguraPx ?? null,
          altura_px: item.alturaPx ?? null,
          duracao_segundos: item.duracaoSegundos ?? null,
        });

        if (anexoErr) {
          setError(`Erro ao registrar anexo: ${anexoErr.message}`);
          return;
        }
      }

      router.push(
        `/solicitacoes/detalhe/?id=${encodeURIComponent(solicitacaoId)}`,
      );
    } catch {
      setError('Falha ao enviar solicitação. Tente novamente.');
    } finally {
      setSubmitting(false);
      setProgressMsg(null);
    }
  };

  return (
    <AppShell
      title="Nova Solicitação"
      subtitle="Identifique, registre com foto/vídeo e acompanhe a resolução"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mx-auto max-w-2xl space-y-5"
      >
        <Card>
          <MediaPicker
            items={mediaItems}
            onChange={setMediaItems}
            disabled={submitting}
          />
        </Card>

        <Card className="space-y-4">
          <CardTitle>Onde está o problema?</CardTitle>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="sol-setor"
                className="block text-sm font-semibold text-navy"
              >
                Setor
              </label>
              <select
                id="sol-setor"
                required
                value={setorId}
                onChange={(e) => {
                  setSetorId(e.target.value);
                  setLocalId('');
                }}
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="">Selecione o setor...</option>
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="sol-local-busca"
                className="block text-sm font-semibold text-navy"
              >
                Filtrar Local
              </label>
              <input
                id="sol-local-busca"
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Ex.: Sala 101, Sanitário..."
                className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="sol-local"
              className="block text-sm font-semibold text-navy"
            >
              Local da ocorrência
            </label>
            <select
              id="sol-local"
              required
              value={localId}
              onChange={(e) => setLocalId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Selecione o local...</option>
              {filteredLocais.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nome}
                  {l.blocoPredio ? ` (${l.blocoPredio})` : ''}
                </option>
              ))}
            </select>
          </div>

          {localAlert && localAlert.totalAbertas > 0 && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Já {localAlert.totalAbertas === 1 ? 'existe' : 'existem'}{' '}
                <strong>{localAlert.totalAbertas}</strong>{' '}
                {localAlert.totalAbertas === 1
                  ? 'solicitação em aberto'
                  : 'solicitações em aberto'}{' '}
                neste local
                {localAlert.categorias.length > 0
                  ? ` (${localAlert.categorias.join(', ')})`
                  : ''}
                . Se for um problema diferente, prossiga normalmente.
              </span>
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="sol-comp"
              className="block text-sm font-semibold text-navy"
            >
              Ponto de referência (opcional)
            </label>
            <input
              id="sol-comp"
              type="text"
              value={complementoLocal}
              onChange={(e) => setComplementoLocal(e.target.value)}
              placeholder="Ex.: Lâmpada próxima à janela direita"
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <CardTitle>O que aconteceu?</CardTitle>

          <div className="space-y-1">
            <label
              htmlFor="sol-cat"
              className="block text-sm font-semibold text-navy"
            >
              Categoria sugerida (opcional)
            </label>
            <select
              id="sol-cat"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
            >
              <option value="">Deixar para a equipe classificar</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="sol-titulo"
              className="block text-sm font-semibold text-navy"
            >
              Resumo do problema
            </label>
            <input
              id="sol-titulo"
              type="text"
              required
              minLength={4}
              maxLength={160}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Torneira da pia com vazamento contínuo"
              className="min-h-[48px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="sol-desc"
              className="block text-sm font-semibold text-navy"
            >
              Descrição detalhada
            </label>
            <textarea
              id="sol-desc"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva o que foi observado para agilizar o diagnóstico da equipe..."
              className="w-full rounded-xl border border-border bg-surface p-3 text-sm"
            />
          </div>
        </Card>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}

        {progressMsg && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900">
            {progressMsg}
          </div>
        )}

        <Button type="submit" fullWidth disabled={submitting}>
          <Send className="h-4 w-4" />
          <span>{submitting ? 'Enviando...' : 'Enviar Solicitação'}</span>
        </Button>
      </form>
    </AppShell>
  );
}
