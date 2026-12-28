import type {
  MetricSolicitacaoInput,
  PriorityCode,
  RequestStatus,
} from '@manutix/shared';
import { getSupabaseBrowserClient } from './supabase';

interface RawMetricRow {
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

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function fetchMetricSolicitacoes(params: {
  unidadeId: string;
  dataInicio?: string;
  dataFim?: string;
}): Promise<MetricSolicitacaoInput[]> {
  const supabase = getSupabaseBrowserClient();
  let query = supabase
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
    .eq('unidade_id', params.unidadeId)
    .order('aberto_em', { ascending: false });

  if (params.dataInicio) {
    query = query.gte('aberto_em', params.dataInicio);
  }
  if (params.dataFim) {
    query = query.lte('aberto_em', params.dataFim);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as unknown as RawMetricRow[]).map((row) => {
    const unidade = unwrap(row.unidades);
    const setor = unwrap(row.setores);
    const local = unwrap(row.locais);
    const categoria = unwrap(row.categorias);
    const prioridade = unwrap(row.prioridades);
    const solicitante = unwrap(row.solicitante);
    const responsavel = unwrap(row.responsavel);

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
