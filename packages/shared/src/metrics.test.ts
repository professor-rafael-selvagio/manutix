import { describe, expect, it } from 'vitest';
import {
  computeDashboardIndicadores,
  generateSolicitacoesCsv,
  type MetricSolicitacaoInput,
} from './metrics.js';

const NOW = new Date('2026-12-28T18:00:00.000Z');

const SAMPLE: MetricSolicitacaoInput[] = [
  {
    id: '1',
    protocolo: 'MTX-2026-0001',
    titulo: 'Lâmpada queimada no corredor',
    status: 'CONCLUIDA',
    unidadeId: 'u1',
    unidadeNome: 'Matriz',
    setorId: 's1',
    setorNome: 'Administrativo',
    localId: 'l1',
    localNome: 'Corredor 1º Andar',
    categoriaId: 'c1',
    categoriaNome: 'Elétrica',
    prioridadeCodigo: 'MEDIA',
    prioridadeNome: 'Média',
    slaHoras: 24,
    solicitanteNome: 'Ana',
    solicitanteSn: '1000001',
    responsavelId: 't1',
    responsavelNome: 'Carlos Técnico',
    responsavelSn: '2000001',
    abertoEm: '2026-12-28T10:00:00.000Z',
    primeiroAtendimentoEm: '2026-12-28T12:00:00.000Z',
    concluidoEm: '2026-12-28T16:00:00.000Z',
  },
  {
    id: '2',
    protocolo: 'MTX-2026-0002',
    titulo: 'Tomada em curto; verificar "disjuntor"',
    status: 'EM_EXECUCAO',
    unidadeId: 'u1',
    unidadeNome: 'Matriz',
    setorId: 's1',
    setorNome: 'Administrativo',
    localId: 'l1',
    localNome: 'Corredor 1º Andar',
    categoriaId: 'c1',
    categoriaNome: 'Elétrica',
    prioridadeCodigo: 'URGENTE',
    prioridadeNome: 'Urgente',
    slaHoras: 2,
    solicitanteNome: 'Bruno',
    solicitanteSn: '1000002',
    responsavelId: 't1',
    responsavelNome: 'Carlos Técnico',
    responsavelSn: '2000001',
    abertoEm: '2026-12-28T14:00:00.000Z',
    primeiroAtendimentoEm: '2026-12-28T15:00:00.000Z',
    concluidoEm: null,
  },
  {
    id: '3',
    protocolo: 'MTX-2026-0003',
    titulo: 'Torneira pingando',
    status: 'ABERTA',
    unidadeId: 'u1',
    unidadeNome: 'Matriz',
    setorId: 's2',
    setorNome: 'Copa',
    localId: 'l2',
    localNome: 'Pia Central',
    categoriaId: 'c2',
    categoriaNome: 'Hidráulica',
    prioridadeCodigo: null,
    prioridadeNome: null,
    slaHoras: null,
    solicitanteNome: 'Ana',
    solicitanteSn: '1000001',
    responsavelId: null,
    responsavelNome: null,
    responsavelSn: null,
    abertoEm: '2026-12-28T17:00:00.000Z',
    primeiroAtendimentoEm: null,
    concluidoEm: null,
  },
];

describe('computeDashboardIndicadores', () => {
  it('computes all 11 KPIs accurately', () => {
    const kpis = computeDashboardIndicadores(SAMPLE, { now: NOW });
    expect(kpis.totalSolicitacoes).toBe(3);
    expect(kpis.solicitacoesAbertas).toBe(2);
    expect(kpis.solicitacoesConcluidas).toBe(1);
    expect(kpis.solicitacoesEmExecucao).toBe(1);
    expect(kpis.solicitacoesAtrasadas).toBe(1);
    expect(kpis.tempoMedioAtendimentoHoras).toBe(1.5);
    expect(kpis.tempoMedioResolucaoHoras).toBe(6);

    expect(kpis.demandasPorCategoria[0]?.categoriaNome).toBe('Elétrica');
    expect(kpis.demandasPorCategoria[0]?.total).toBe(2);
    expect(kpis.demandasPorUnidade[0]?.unidadeNome).toBe('Matriz');
    expect(kpis.demandasPorSetor[0]?.setorNome).toBe('Administrativo');
    expect(kpis.produtividadePorFuncionario[0]?.nome).toBe('Carlos Técnico');
    expect(kpis.produtividadePorFuncionario[0]?.concluidas).toBe(1);
    expect(kpis.produtividadePorFuncionario[0]?.emAndamento).toBe(1);
    expect(kpis.solicitacoesRecorrentes.length).toBe(1);
    expect(kpis.solicitacoesRecorrentes[0]?.total).toBe(2);
  });
});

describe('generateSolicitacoesCsv', () => {
  it('generates UTF-8 BOM CSV with semicolon delimiter and escaped quotes', () => {
    const csv = generateSolicitacoesCsv(SAMPLE, { now: NOW });
    expect(csv.startsWith('\uFEFFProtocolo;Unidade;Setor;')).toBe(true);
    expect(csv.includes('"Tomada em curto; verificar ""disjuntor"""')).toBe(
      true,
    );
    expect(csv.includes('MTX-2026-0001')).toBe(true);
  });
});
