'use client';

import type { LocalDto, SetorDto, UnidadeDto } from '@manutix/shared';
import { Building2, MapPin, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function AdminEstruturaPage() {
  const { isGestor, selectedUnidadeId, loading, refreshProfile } = useAuth();
  const [unidades, setUnidades] = useState<UnidadeDto[]>([]);
  const [setores, setSetores] = useState<SetorDto[]>([]);
  const [locais, setLocais] = useState<LocalDto[]>([]);
  const [selectedSetorId, setSelectedSetorId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [unCodigo, setUnCodigo] = useState('');
  const [unNome, setUnNome] = useState('');
  const [unCidade, setUnCidade] = useState('');
  const [unUf, setUnUf] = useState('');
  const [unDominios, setUnDominios] = useState('');

  const [setorNome, setSetorNome] = useState('');
  const [setorSigla, setSetorSigla] = useState('');

  const [localNome, setLocalNome] = useState('');
  const [localBloco, setLocalBloco] = useState('');
  const [localAndar, setLocalAndar] = useState('');

  const loadData = useCallback(async () => {
    setError(null);
    const supabase = getSupabaseBrowserClient();

    const { data: uData, error: uErr } = await supabase
      .from('unidades')
      .select('*')
      .order('nome', { ascending: true });
    if (uErr) {
      setError(uErr.message);
      return;
    }
    setUnidades(
      (uData ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        codigo: String(r.codigo),
        nome: String(r.nome),
        cnpjIdentificador: (r.cnpj_identificador as string | null) ?? null,
        endereco: (r.endereco as string | null) ?? null,
        cidade: (r.cidade as string | null) ?? null,
        uf: (r.uf as string | null) ?? null,
        dominiosEmailPermitidos: Array.isArray(r.dominios_email_permitidos)
          ? (r.dominios_email_permitidos as string[])
          : [],
        configuracoesJson: {
          permitir_auto_atribuicao: true,
          exigir_foto_conclusao: false,
        },
        ativo: Boolean(r.ativo),
      })),
    );

    if (!selectedUnidadeId) return;

    const { data: sData } = await supabase
      .from('setores')
      .select('*')
      .eq('unidade_id', selectedUnidadeId)
      .order('nome', { ascending: true });

    const sList: SetorDto[] = (sData ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      unidadeId: String(r.unidade_id),
      nome: String(r.nome),
      sigla: (r.sigla as string | null) ?? null,
      descricao: (r.descricao as string | null) ?? null,
      ativo: Boolean(r.ativo),
    }));
    setSetores(sList);
    if (sList[0] && !sList.some((s) => s.id === selectedSetorId)) {
      setSelectedSetorId(sList[0].id);
    }

    const { data: lData } = await supabase
      .from('locais')
      .select('*')
      .eq('unidade_id', selectedUnidadeId)
      .order('nome', { ascending: true });

    setLocais(
      (lData ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        unidadeId: String(r.unidade_id),
        setorId: String(r.setor_id),
        nome: String(r.nome),
        blocoPredio: (r.bloco_predio as string | null) ?? null,
        andar: (r.andar as string | null) ?? null,
        pontoReferencia: (r.ponto_referencia as string | null) ?? null,
        codigoEtiquetaQr: (r.codigo_etiqueta_qr as string | null) ?? null,
        ativo: Boolean(r.ativo),
      })),
    );
  }, [selectedUnidadeId, selectedSetorId]);

  useEffect(() => {
    if (isGestor) {
      void loadData();
    }
  }, [isGestor, loadData]);

  if (loading) {
    return (
      <AppShell title="Estrutura Física">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!isGestor) {
    return (
      <AppShell title="Estrutura Física">
        <Card>
          <CardTitle>Acesso restrito</CardTitle>
          <CardDescription>
            Esta área é exclusiva do perfil Gestor de Manutenção.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  const handleCreateUnidade = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = getSupabaseBrowserClient();
    const dominios = unDominios
      .split(',')
      .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);

    const { error: err } = await supabase.from('unidades').insert({
      codigo: unCodigo.trim().toUpperCase(),
      nome: unNome.trim(),
      cidade: unCidade.trim() || null,
      uf: unUf.trim().toUpperCase() || null,
      dominios_email_permitidos: dominios,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setUnCodigo('');
    setUnNome('');
    setUnCidade('');
    setUnUf('');
    setUnDominios('');
    await refreshProfile();
    await loadData();
  };

  const handleCreateSetor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnidadeId) return;
    setError(null);
    const { error: err } = await getSupabaseBrowserClient()
      .from('setores')
      .insert({
        unidade_id: selectedUnidadeId,
        nome: setorNome.trim(),
        sigla: setorSigla.trim().toUpperCase() || null,
      });
    if (err) {
      setError(err.message);
      return;
    }
    setSetorNome('');
    setSetorSigla('');
    await loadData();
  };

  const handleCreateLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnidadeId || !selectedSetorId) return;
    setError(null);
    const { error: err } = await getSupabaseBrowserClient()
      .from('locais')
      .insert({
        unidade_id: selectedUnidadeId,
        setor_id: selectedSetorId,
        nome: localNome.trim(),
        bloco_predio: localBloco.trim() || null,
        andar: localAndar.trim() || null,
      });
    if (err) {
      setError(err.message);
      return;
    }
    setLocalNome('');
    setLocalBloco('');
    setLocalAndar('');
    await loadData();
  };

  const toggleStatus = async (
    table: 'unidades' | 'setores' | 'locais',
    id: string,
    current: boolean,
  ) => {
    await getSupabaseBrowserClient()
      .from(table)
      .update({ ativo: !current })
      .eq('id', id);
    await loadData();
  };

  return (
    <AppShell
      title="Estrutura Física"
      subtitle="Gerencie Unidades, Setores e Locais de atendimento"
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        {/* Unidades */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-action" />
            <CardTitle>Unidades / Filiais</CardTitle>
          </div>
          <form
            onSubmit={(e) => void handleCreateUnidade(e)}
            className="grid gap-3 sm:grid-cols-5"
          >
            <input
              required
              placeholder="Código (ex. FILIAL1)"
              value={unCodigo}
              onChange={(e) => setUnCodigo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border px-3 text-sm"
            />
            <input
              required
              placeholder="Nome da Unidade"
              value={unNome}
              onChange={(e) => setUnNome(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border px-3 text-sm sm:col-span-2"
            />
            <input
              placeholder="Domínios (ex. empresa.com)"
              value={unDominios}
              onChange={(e) => setUnDominios(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border px-3 text-sm"
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              <span>Unidade</span>
            </Button>
          </form>

          <div className="grid gap-2 sm:grid-cols-2">
            {unidades.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-navy">
                    {u.codigo} — {u.nome}
                  </p>
                  <p className="text-xs text-slate-500">
                    Domínios:{' '}
                    {u.dominiosEmailPermitidos.length > 0
                      ? u.dominiosEmailPermitidos.join(', ')
                      : 'Qualquer domínio'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleStatus('unidades', u.id, u.ativo)}
                  className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-navy"
                >
                  {u.ativo ? 'Ativa' : 'Inativa'}
                </button>
              </div>
            ))}
          </div>
        </Card>

        {/* Setores e Locais da Unidade Ativa */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <CardTitle>Setores da Unidade Ativa</CardTitle>
            <form
              onSubmit={(e) => void handleCreateSetor(e)}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                required
                placeholder="Nome do Setor"
                value={setorNome}
                onChange={(e) => setSetorNome(e.target.value)}
                className="min-h-[44px] flex-1 rounded-xl border border-border px-3 text-sm"
              />
              <input
                placeholder="Sigla"
                value={setorSigla}
                onChange={(e) => setSetorSigla(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border px-3 text-sm sm:w-24"
              />
              <Button type="submit">
                <Plus className="h-4 w-4" />
                <span>Setor</span>
              </Button>
            </form>

            <ul className="space-y-2">
              {setores.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedSetorId(s.id)}
                    className="text-left font-semibold text-navy hover:text-action"
                  >
                    {s.sigla ? `[${s.sigla}] ` : ''}
                    {s.nome}
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleStatus('setores', s.id, s.ativo)}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold"
                  >
                    {s.ativo ? 'Ativo' : 'Inativo'}
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-action" />
              <CardTitle>Locais</CardTitle>
            </div>
            <form
              onSubmit={(e) => void handleCreateLocal(e)}
              className="space-y-2"
            >
              <select
                required
                value={selectedSetorId}
                onChange={(e) => setSelectedSetorId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-border bg-surface px-3 text-sm"
              >
                {setores.map((s) => (
                  <option key={s.id} value={s.id}>
                    Setor: {s.nome}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Nome do Local (ex. Sala 204)"
                  value={localNome}
                  onChange={(e) => setLocalNome(e.target.value)}
                  className="col-span-2 min-h-[44px] rounded-xl border border-border px-3 text-sm"
                />
                <input
                  placeholder="Bloco / Prédio"
                  value={localBloco}
                  onChange={(e) => setLocalBloco(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-border px-3 text-sm"
                />
                <input
                  placeholder="Andar"
                  value={localAndar}
                  onChange={(e) => setLocalAndar(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-border px-3 text-sm"
                />
              </div>
              <Button type="submit" fullWidth>
                <Plus className="h-4 w-4" />
                <span>Adicionar Local</span>
              </Button>
            </form>

            <ul className="space-y-2">
              {locais
                .filter((l) => !selectedSetorId || l.setorId === selectedSetorId)
                .map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-navy">{l.nome}</p>
                      <p className="text-xs text-slate-500">
                        {[l.blocoPredio, l.andar].filter(Boolean).join(' · ') ||
                          'Sem complemento'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleStatus('locais', l.id, l.ativo)}
                      className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold"
                    >
                      {l.ativo ? 'Ativo' : 'Inativo'}
                    </button>
                  </li>
                ))}
            </ul>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
