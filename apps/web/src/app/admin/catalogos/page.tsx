'use client';

import type {
  CategoriaDto,
  PriorityCode,
  PrioridadeDto,
} from '@manutix/shared';
import { Layers, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { PriorityBadge } from '@/components/ui/priority-badge';
import { useAuth } from '@/contexts/auth-context';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function AdminCatalogosPage() {
  const { isGestor, selectedUnidadeId, loading } = useAuth();
  const [categorias, setCategorias] = useState<CategoriaDto[]>([]);
  const [prioridades, setPrioridades] = useState<PrioridadeDto[]>([]);
  const [catNome, setCatNome] = useState('');
  const [catCor, setCatCor] = useState('#2563EB');
  const [catSla, setCatSla] = useState('24');
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    const supabase = getSupabaseBrowserClient();

    const { data: cData, error: cErr } = await supabase
      .from('categorias')
      .select('*')
      .order('nome', { ascending: true });
    if (cErr) {
      setError(cErr.message);
      return;
    }
    setCategorias(
      (cData ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        unidadeId: (r.unidade_id as string | null) ?? null,
        nome: String(r.nome),
        descricao: (r.descricao as string | null) ?? null,
        icone: (r.icone as string | null) ?? null,
        corHex: String(r.cor_hex ?? '#2563EB'),
        slaAtendimentoHoras: (r.sla_atendimento_horas as number | null) ?? null,
        slaResolucaoHoras: (r.sla_resolucao_horas as number | null) ?? null,
        ativo: Boolean(r.ativo),
      })),
    );

    const { data: pData } = await supabase
      .from('prioridades')
      .select('*')
      .order('nivel_peso', { ascending: true });
    setPrioridades(
      (pData ?? []).map((r: Record<string, unknown>) => ({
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
  }, []);

  useEffect(() => {
    if (isGestor) {
      void loadData();
    }
  }, [isGestor, loadData]);

  if (loading) {
    return (
      <AppShell title="Catálogos Operacionais">
        <Card>Carregando...</Card>
      </AppShell>
    );
  }

  if (!isGestor) {
    return (
      <AppShell title="Catálogos Operacionais">
        <Card>
          <CardTitle>Acesso restrito</CardTitle>
          <CardDescription>
            Esta área é exclusiva do perfil Gestor de Manutenção.
          </CardDescription>
        </Card>
      </AppShell>
    );
  }

  const handleCreateCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const { error: err } = await getSupabaseBrowserClient()
      .from('categorias')
      .insert({
        unidade_id: selectedUnidadeId,
        nome: catNome.trim(),
        cor_hex: catCor,
        sla_resolucao_horas: Number(catSla) || null,
      });
    if (err) {
      setError(err.message);
      return;
    }
    setCatNome('');
    await loadData();
  };

  const handleUpdateSlaPrioridade = async (id: string, horas: number) => {
    await getSupabaseBrowserClient()
      .from('prioridades')
      .update({ sla_referencia_horas: horas })
      .eq('id', id);
    await loadData();
  };

  return (
    <AppShell
      title="Catálogos Operacionais"
      subtitle="Categorias de manutenção e níveis de prioridade/SLA"
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            {error}
          </div>
        )}

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-action" />
            <CardTitle>Categorias de Manutenção</CardTitle>
          </div>
          <form
            onSubmit={(e) => void handleCreateCategoria(e)}
            className="grid gap-3 sm:grid-cols-4"
          >
            <input
              required
              placeholder="Nova categoria (ex. Pintura)"
              value={catNome}
              onChange={(e) => setCatNome(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border px-3 text-sm sm:col-span-2"
            />
            <input
              type="number"
              min={1}
              placeholder="SLA Resolução (h)"
              value={catSla}
              onChange={(e) => setCatSla(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border px-3 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Cor da categoria"
                value={catCor}
                onChange={(e) => setCatCor(e.target.value)}
                className="h-[48px] w-14 rounded-xl border border-border p-1"
              />
              <Button type="submit" className="flex-1">
                <Plus className="h-4 w-4" />
                <span>Criar</span>
              </Button>
            </div>
          </form>

          <div className="grid gap-2 sm:grid-cols-2">
            {categorias.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: c.corHex }}
                  />
                  <div>
                    <p className="font-semibold text-navy">{c.nome}</p>
                    <p className="text-xs text-slate-500">
                      {c.unidadeId ? 'Específica da unidade' : 'Global'} · SLA{' '}
                      {c.slaResolucaoHoras ?? '—'}h
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-slate-600">
                  {c.ativo ? 'Ativa' : 'Inativa'}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <CardTitle>Prioridades e SLA de Referência</CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {prioridades.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-border bg-canvas p-3.5"
              >
                <div className="space-y-1">
                  <PriorityBadge priority={p.codigo} />
                  <p className="text-xs text-slate-500">
                    Peso {p.nivelPeso} ·{' '}
                    {p.padraoAbertura ? 'Padrão na abertura' : 'Triagem'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">
                    SLA (h)
                  </label>
                  <input
                    type="number"
                    min={1}
                    defaultValue={p.slaReferenciaHoras}
                    onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (val > 0 && val !== p.slaReferenciaHoras) {
                        void handleUpdateSlaPrioridade(p.id, val);
                      }
                    }}
                    className="min-h-[40px] w-20 rounded-xl border border-border bg-surface px-2.5 font-mono text-sm"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
