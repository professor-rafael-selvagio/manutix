import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';
import { InMemoryFase6Repository } from '../repositories/fase6-repository.js';

describe('Fase 6 — Dashboard de Indicadores (11 KPIs) e Exportação CSV', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  const repo6 = new InMemoryFase6Repository(repo1, repo2);
  let app: Awaited<ReturnType<typeof buildApp>>;

  const unidadeId = '11111111-1111-4111-8111-111111111111';
  const setorId = '22222222-2222-4222-8222-222222222222';
  const localId = '33333333-3333-4333-8333-333333333333';
  const categoriaId = '44444444-4444-4444-8444-444444444444';
  const prioridadeId = '55555555-5555-4555-8555-555555555555';

  const solId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const tecId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const gesId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  beforeAll(async () => {
    repo1.unidades.push({
      id: unidadeId,
      codigo: 'MATRIZ',
      nome: 'Unidade Matriz',
      cnpjIdentificador: null,
      endereco: null,
      cidade: 'São Paulo',
      uf: 'SP',
      dominiosEmailPermitidos: [],
      configuracoesJson: {
        permitir_auto_atribuicao: true,
        exigir_foto_conclusao: false,
      },
      ativo: true,
    });
    repo1.setores.push({
      id: setorId,
      unidadeId,
      nome: 'Operações',
      sigla: 'OPE',
      descricao: null,
      ativo: true,
    });
    repo1.locais.push({
      id: localId,
      unidadeId,
      setorId,
      nome: 'Galpão A',
      blocoPredio: null,
      andar: null,
      pontoReferencia: null,
      codigoEtiquetaQr: null,
      ativo: true,
    });
    repo1.categorias.push({
      id: categoriaId,
      unidadeId,
      nome: 'Elétrica',
      descricao: null,
      corHex: '#2563EB',
      icone: 'zap',
      slaAtendimentoHoras: 4,
      slaResolucaoHoras: 24,
      ativo: true,
    });
    repo1.prioridades.push({
      id: prioridadeId,
      codigo: 'URGENTE',
      nome: 'Urgente',
      nivelPeso: 4,
      slaReferenciaHoras: 2,
      corHex: '#DC2626',
      padraoAbertura: false,
      ativo: true,
    });

    repo1.usuarios.set(solId, {
      id: solId,
      sn: '6000001',
      nome: 'Solicitante Teste',
      email: 'sol@empresa.com',
      telefone: null,
      cargo: null,
      ativo: true,
      vinculos: [
        {
          id: 'v-sol',
          unidadeId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'SOLICITANTE',
          ativo: true,
        },
      ],
    });
    repo1.usuarios.set(tecId, {
      id: tecId,
      sn: '6000002',
      nome: 'Técnico Teste',
      email: 'tec@empresa.com',
      telefone: null,
      cargo: null,
      ativo: true,
      vinculos: [
        {
          id: 'v-tec',
          unidadeId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'MANUTENCAO',
          ativo: true,
        },
      ],
    });
    repo1.usuarios.set(gesId, {
      id: gesId,
      sn: '6000003',
      nome: 'Gestor Teste',
      email: 'ges@empresa.com',
      telefone: null,
      cargo: null,
      ativo: true,
      vinculos: [
        {
          id: 'v-ges',
          unidadeId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'GESTOR',
          ativo: true,
        },
      ],
    });

    repo1.tokens.set('token-sol', solId);
    repo1.tokens.set('token-tec', tecId);
    repo1.tokens.set('token-ges', gesId);

    const now = new Date();
    const sixHoursAgo = new Date(now.getTime() - 6 * 3_600_000).toISOString();
    const fourHoursAgo = new Date(now.getTime() - 4 * 3_600_000).toISOString();
    const twoHoursAgo = new Date(now.getTime() - 2 * 3_600_000).toISOString();

    repo2.solicitacoes.push(
      Object.assign(
        {
          id: '99999999-9999-4999-8999-999999999991',
          protocolo: 'MTX-2026-6001',
          unidadeId,
          setorId,
          localId,
          categoriaId,
          prioridadeId,
          solicitanteId: solId,
          responsavelAtualId: tecId,
          titulo: 'Quadro de energia sem fase',
          descricao: 'Disjuntor desarmando',
          complementoLocal: null,
          status: 'CONCLUIDA' as const,
          abertoEm: sixHoursAgo,
          triadoEm: fourHoursAgo,
          execucaoIniciadaEm: fourHoursAgo,
          concluidoEm: twoHoursAgo,
          canceladoEm: null,
          motivoCancelamento: null,
          reabertaContagem: 0,
          anexos: [],
          historico: [],
        },
        { primeiroAtendimentoEm: fourHoursAgo },
      ),
      Object.assign(
        {
          id: '99999999-9999-4999-8999-999999999992',
          protocolo: 'MTX-2026-6002',
          unidadeId,
          setorId,
          localId,
          categoriaId,
          prioridadeId,
          solicitanteId: solId,
          responsavelAtualId: tecId,
          titulo: 'Novo curto no mesmo quadro',
          descricao: 'Recorrência no Galpão A',
          complementoLocal: null,
          status: 'EM_EXECUCAO' as const,
          abertoEm: sixHoursAgo,
          triadoEm: fourHoursAgo,
          execucaoIniciadaEm: fourHoursAgo,
          concluidoEm: null,
          canceladoEm: null,
          motivoCancelamento: null,
          reabertaContagem: 0,
          anexos: [],
          historico: [],
        },
        { primeiroAtendimentoEm: fourHoursAgo },
      ),
    );

    const env = loadEnv({
      NODE_ENV: 'test',
      PORT: '3096',
      SUPABASE_URL: '',
      SUPABASE_ANON_KEY: '',
      SUPABASE_SERVICE_ROLE_KEY: '',
      CORS_ORIGINS: 'http://localhost:3000',
    });

    app = await buildApp({
      env,
      logger: false,
      repository: repo1,
      fase2Repository: repo2,
      fase6Repository: repo6,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloqueia acesso ao dashboard e CSV para SOLICITANTE e MANUTENCAO (403)', async () => {
    for (const token of ['token-sol', 'token-tec']) {
      const dashRes = await app.inject({
        method: 'GET',
        url: `/api/v1/relatorios/dashboard?unidadeId=${unidadeId}`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(dashRes.statusCode).toBe(403);

      const csvRes = await app.inject({
        method: 'GET',
        url: `/api/v1/relatorios/exportar.csv?unidadeId=${unidadeId}`,
        headers: { authorization: `Bearer ${token}` },
      });
      expect(csvRes.statusCode).toBe(403);
    }
  });

  it('retorna os 11 KPIs corretamente para GESTOR', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/relatorios/dashboard?unidadeId=${unidadeId}`,
      headers: { authorization: 'Bearer token-ges' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      unidadeId: string;
      indicadores: {
        totalSolicitacoes: number;
        solicitacoesAbertas: number;
        solicitacoesConcluidas: number;
        solicitacoesEmExecucao: number;
        solicitacoesAtrasadas: number;
        tempoMedioAtendimentoHoras: number | null;
        tempoMedioResolucaoHoras: number | null;
        demandasPorCategoria: Array<{ categoriaNome: string; total: number }>;
        demandasPorSetor: Array<{ setorNome: string; total: number }>;
        produtividadePorFuncionario: Array<{ nome: string; concluidas: number; emAndamento: number }>;
        solicitacoesPorPrioridade: Array<{ codigo: string; total: number }>;
        solicitacoesRecorrentes: Array<{ localNome: string; total: number }>;
      };
    };

    expect(body.unidadeId).toBe(unidadeId);
    expect(body.indicadores.totalSolicitacoes).toBe(2);
    expect(body.indicadores.solicitacoesAbertas).toBe(1);
    expect(body.indicadores.solicitacoesConcluidas).toBe(1);
    expect(body.indicadores.solicitacoesEmExecucao).toBe(1);
    expect(body.indicadores.solicitacoesAtrasadas).toBe(1);
    expect(body.indicadores.tempoMedioAtendimentoHoras).toBe(2);
    expect(body.indicadores.tempoMedioResolucaoHoras).toBe(4);
    expect(body.indicadores.demandasPorCategoria[0]?.categoriaNome).toBe('Elétrica');
    expect(body.indicadores.demandasPorSetor[0]?.setorNome).toBe('Operações');
    expect(body.indicadores.produtividadePorFuncionario[0]?.nome).toBe('Técnico Teste');
    expect(body.indicadores.solicitacoesPorPrioridade.find((p) => p.codigo === 'URGENTE')?.total).toBe(2);
    expect(body.indicadores.solicitacoesRecorrentes[0]?.localNome).toBe('Galpão A');
    expect(body.indicadores.solicitacoesRecorrentes[0]?.total).toBe(2);
  });

  it('exporta CSV com BOM UTF-8 e separador ponto e vírgula para GESTOR', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/relatorios/exportar.csv?unidadeId=${unidadeId}`,
      headers: { authorization: 'Bearer token-ges' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('manutix-solicitacoes.csv');
    expect(res.body.startsWith('\uFEFFProtocolo;Unidade;Setor;')).toBe(true);
    expect(res.body).toContain('MTX-2026-6001');
    expect(res.body).toContain('MTX-2026-6002');
  });
});
