import {
  PRIORITY_META,
  REQUEST_STATUS_META,
  type PriorityCode,
  type RequestStatus,
} from './constants.js';
import { isSolicitacaoAtrasada } from './workflow.js';

export interface MetricSolicitacaoInput {
  id: string;
  protocolo: string;
  titulo: string;
  status: RequestStatus;
  unidadeId: string;
  unidadeNome: string;
  setorId: string;
  setorNome: string;
  localId: string;
  localNome: string;
  categoriaId: string;
  categoriaNome: string;
  prioridadeCodigo: PriorityCode | null;
  prioridadeNome: string | null;
  slaHoras: number | null;
  solicitanteNome: string;
  solicitanteSn: string;
  responsavelId: string | null;
  responsavelNome: string | null;
  responsavelSn: string | null;
  abertoEm: string;
  primeiroAtendimentoEm: string | null;
  concluidoEm: string | null;
}

export interface DemandaPorCategoriaDto {
  categoriaId: string;
  categoriaNome: string;
  total: number;
  abertas: number;
  concluidas: number;
}

export interface DemandaPorUnidadeDto {
  unidadeId: string;
  unidadeNome: string;
  total: number;
  abertas: number;
  concluidas: number;
}

export interface DemandaPorSetorDto {
  unidadeId: string;
  unidadeNome: string;
  setorId: string;
  setorNome: string;
  total: number;
  abertas: number;
  concluidas: number;
}

export interface ProdutividadeFuncionarioDto {
  usuarioId: string;
  nome: string;
  sn: string;
  concluidas: number;
  emAndamento: number;
  tempoMedioResolucaoHoras: number | null;
}

export interface SolicitacaoPorPrioridadeDto {
  codigo: PriorityCode | 'SEM_PRIORIDADE';
  nome: string;
  total: number;
  atrasadas: number;
}

export interface SolicitacaoRecorrenteDto {
  localId: string;
  localNome: string;
  setorNome: string;
  categoriaId: string;
  categoriaNome: string;
  total: number;
  ultimaOcorrenciaEm: string;
}

export interface DashboardIndicadoresDto {
  totalSolicitacoes: number;
  solicitacoesAbertas: number;
  solicitacoesConcluidas: number;
  solicitacoesEmExecucao: number;
  solicitacoesAtrasadas: number;
  tempoMedioAtendimentoHoras: number | null;
  tempoMedioResolucaoHoras: number | null;
  demandasPorCategoria: DemandaPorCategoriaDto[];
  demandasPorUnidade: DemandaPorUnidadeDto[];
  demandasPorSetor: DemandaPorSetorDto[];
  produtividadePorFuncionario: ProdutividadeFuncionarioDto[];
  solicitacoesPorPrioridade: SolicitacaoPorPrioridadeDto[];
  solicitacoesRecorrentes: SolicitacaoRecorrenteDto[];
}

function roundHours(msTotal: number, count: number): number | null {
  if (count <= 0) return null;
  return Math.round((msTotal / count / 3_600_000) * 100) / 100;
}

function diffMs(startIso: string, endIso: string | null): number | null {
  if (!endIso) return null;
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return end - start;
}

export function computeDashboardIndicadores(
  items: MetricSolicitacaoInput[],
  options: { now?: Date; recurrenceThreshold?: number } = {},
): DashboardIndicadoresDto {
  const now = options.now ?? new Date();
  const recurrenceThreshold = options.recurrenceThreshold ?? 2;

  let solicitacoesAbertas = 0;
  let solicitacoesConcluidas = 0;
  let solicitacoesEmExecucao = 0;
  let solicitacoesAtrasadas = 0;

  let atendimentoMsSum = 0;
  let atendimentoCount = 0;
  let resolucaoMsSum = 0;
  let resolucaoCount = 0;

  const categoriaMap = new Map<string, DemandaPorCategoriaDto>();
  const unidadeMap = new Map<string, DemandaPorUnidadeDto>();
  const setorMap = new Map<string, DemandaPorSetorDto>();
  const funcionarioMap = new Map<
    string,
    ProdutividadeFuncionarioDto & { _resMs: number; _resCount: number }
  >();
  const prioridadeMap = new Map<
    PriorityCode | 'SEM_PRIORIDADE',
    SolicitacaoPorPrioridadeDto
  >();
  const recorrenciaMap = new Map<string, SolicitacaoRecorrenteDto>();

  for (const code of ['URGENTE', 'ALTA', 'MEDIA', 'BAIXA'] as const) {
    prioridadeMap.set(code, {
      codigo: code,
      nome: PRIORITY_META[code].label,
      total: 0,
      atrasadas: 0,
    });
  }

  for (const item of items) {
    const isClosed =
      item.status === 'CONCLUIDA' || item.status === 'CANCELADA';
    if (!isClosed) solicitacoesAbertas += 1;
    if (item.status === 'CONCLUIDA') solicitacoesConcluidas += 1;
    if (item.status === 'EM_EXECUCAO') solicitacoesEmExecucao += 1;

    const atrasada = isSolicitacaoAtrasada({
      status: item.status,
      abertoEm: item.abertoEm,
      slaHoras: item.slaHoras,
      now,
    });
    if (atrasada) solicitacoesAtrasadas += 1;

    const atMs = diffMs(item.abertoEm, item.primeiroAtendimentoEm);
    if (atMs !== null) {
      atendimentoMsSum += atMs;
      atendimentoCount += 1;
    }

    const resMs = diffMs(item.abertoEm, item.concluidoEm);
    if (resMs !== null) {
      resolucaoMsSum += resMs;
      resolucaoCount += 1;
    }

    // Por categoria
    const cat = categoriaMap.get(item.categoriaId) ?? {
      categoriaId: item.categoriaId,
      categoriaNome: item.categoriaNome,
      total: 0,
      abertas: 0,
      concluidas: 0,
    };
    cat.total += 1;
    if (!isClosed) cat.abertas += 1;
    if (item.status === 'CONCLUIDA') cat.concluidas += 1;
    categoriaMap.set(item.categoriaId, cat);

    // Por unidade
    const uni = unidadeMap.get(item.unidadeId) ?? {
      unidadeId: item.unidadeId,
      unidadeNome: item.unidadeNome,
      total: 0,
      abertas: 0,
      concluidas: 0,
    };
    uni.total += 1;
    if (!isClosed) uni.abertas += 1;
    if (item.status === 'CONCLUIDA') uni.concluidas += 1;
    unidadeMap.set(item.unidadeId, uni);

    // Por setor
    const setorKey = `${item.unidadeId}::${item.setorId}`;
    const setor = setorMap.get(setorKey) ?? {
      unidadeId: item.unidadeId,
      unidadeNome: item.unidadeNome,
      setorId: item.setorId,
      setorNome: item.setorNome,
      total: 0,
      abertas: 0,
      concluidas: 0,
    };
    setor.total += 1;
    if (!isClosed) setor.abertas += 1;
    if (item.status === 'CONCLUIDA') setor.concluidas += 1;
    setorMap.set(setorKey, setor);

    // Produtividade por funcionário
    if (item.responsavelId && item.responsavelNome) {
      const func = funcionarioMap.get(item.responsavelId) ?? {
        usuarioId: item.responsavelId,
        nome: item.responsavelNome,
        sn: item.responsavelSn ?? '-',
        concluidas: 0,
        emAndamento: 0,
        tempoMedioResolucaoHoras: null,
        _resMs: 0,
        _resCount: 0,
      };
      if (item.status === 'CONCLUIDA') {
        func.concluidas += 1;
        if (resMs !== null) {
          func._resMs += resMs;
          func._resCount += 1;
        }
      } else if (item.status !== 'CANCELADA') {
        func.emAndamento += 1;
      }
      funcionarioMap.set(item.responsavelId, func);
    }

    // Por prioridade
    const prioKey: PriorityCode | 'SEM_PRIORIDADE' =
      item.prioridadeCodigo ?? 'SEM_PRIORIDADE';
    const prio = prioridadeMap.get(prioKey) ?? {
      codigo: prioKey,
      nome: item.prioridadeNome ?? 'Sem prioridade',
      total: 0,
      atrasadas: 0,
    };
    prio.total += 1;
    if (atrasada) prio.atrasadas += 1;
    prioridadeMap.set(prioKey, prio);

    // Recorrência (local + categoria)
    if (item.status !== 'CANCELADA') {
      const recKey = `${item.localId}::${item.categoriaId}`;
      const rec = recorrenciaMap.get(recKey) ?? {
        localId: item.localId,
        localNome: item.localNome,
        setorNome: item.setorNome,
        categoriaId: item.categoriaId,
        categoriaNome: item.categoriaNome,
        total: 0,
        ultimaOcorrenciaEm: item.abertoEm,
      };
      rec.total += 1;
      if (new Date(item.abertoEm).getTime() > new Date(rec.ultimaOcorrenciaEm).getTime()) {
        rec.ultimaOcorrenciaEm = item.abertoEm;
      }
      recorrenciaMap.set(recKey, rec);
    }
  }

  return {
    totalSolicitacoes: items.length,
    solicitacoesAbertas,
    solicitacoesConcluidas,
    solicitacoesEmExecucao,
    solicitacoesAtrasadas,
    tempoMedioAtendimentoHoras: roundHours(atendimentoMsSum, atendimentoCount),
    tempoMedioResolucaoHoras: roundHours(resolucaoMsSum, resolucaoCount),
    demandasPorCategoria: Array.from(categoriaMap.values()).sort(
      (a, b) => b.total - a.total,
    ),
    demandasPorUnidade: Array.from(unidadeMap.values()).sort(
      (a, b) => b.total - a.total,
    ),
    demandasPorSetor: Array.from(setorMap.values()).sort(
      (a, b) => b.total - a.total,
    ),
    produtividadePorFuncionario: Array.from(funcionarioMap.values())
      .map(({ _resMs, _resCount, ...rest }) => ({
        ...rest,
        tempoMedioResolucaoHoras: roundHours(_resMs, _resCount),
      }))
      .sort(
        (a, b) =>
          b.concluidas - a.concluidas || b.emAndamento - a.emAndamento,
      ),
    solicitacoesPorPrioridade: Array.from(prioridadeMap.values()),
    solicitacoesRecorrentes: Array.from(recorrenciaMap.values())
      .filter((r) => r.total >= recurrenceThreshold)
      .sort((a, b) => b.total - a.total),
  };
}

function escapeCsvCell(value: string | null | undefined): string {
  const text = value ?? '';
  if (/[;"\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function generateSolicitacoesCsv(
  items: MetricSolicitacaoInput[],
  options: { now?: Date } = {},
): string {
  const now = options.now ?? new Date();
  const header = [
    'Protocolo',
    'Unidade',
    'Setor',
    'Local',
    'Categoria',
    'Prioridade',
    'Status',
    'Solicitante',
    'SN Solicitante',
    'Responsável',
    'SN Responsável',
    'Título',
    'Aberto em',
    '1º Atendimento em',
    'Concluído em',
    'Atrasada',
  ].join(';');

  const lines = items.map((item) => {
    const atrasada = isSolicitacaoAtrasada({
      status: item.status,
      abertoEm: item.abertoEm,
      slaHoras: item.slaHoras,
      now,
    });
    return [
      escapeCsvCell(item.protocolo),
      escapeCsvCell(item.unidadeNome),
      escapeCsvCell(item.setorNome),
      escapeCsvCell(item.localNome),
      escapeCsvCell(item.categoriaNome),
      escapeCsvCell(item.prioridadeNome ?? 'Sem prioridade'),
      escapeCsvCell(REQUEST_STATUS_META[item.status].label),
      escapeCsvCell(item.solicitanteNome),
      escapeCsvCell(item.solicitanteSn),
      escapeCsvCell(item.responsavelNome ?? 'Não atribuído'),
      escapeCsvCell(item.responsavelSn ?? '-'),
      escapeCsvCell(item.titulo),
      escapeCsvCell(item.abertoEm),
      escapeCsvCell(item.primeiroAtendimentoEm ?? ''),
      escapeCsvCell(item.concluidoEm ?? ''),
      escapeCsvCell(atrasada ? 'Sim' : 'Não'),
    ].join(';');
  });

  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}
