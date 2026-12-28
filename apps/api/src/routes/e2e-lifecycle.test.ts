import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { NoopEmailService } from '../lib/mailer.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';
import { InMemoryFase3Repository } from '../repositories/fase3-repository.js';
import { InMemoryFase4Repository } from '../repositories/fase4-repository.js';
import { InMemoryFase5Repository } from '../repositories/fase5-repository.js';
import { InMemoryFase6Repository } from '../repositories/fase6-repository.js';

describe('E2E — Ciclo completo do Manutix (Abertura -> Triagem -> Execução -> Comunicação -> Reabertura -> KPIs & CSV)', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  const repo3 = new InMemoryFase3Repository(repo1, repo2);
  const repo4 = new InMemoryFase4Repository(repo1, repo2, repo3);
  const repo5 = new InMemoryFase5Repository(repo1, repo2);
  const repo6 = new InMemoryFase6Repository(repo1, repo2);
  const emailService = new NoopEmailService();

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
      nome: 'Administrativo',
      sigla: 'ADM',
      descricao: null,
      ativo: true,
    });
    repo1.locais.push({
      id: localId,
      unidadeId,
      setorId,
      nome: 'Recepção Principal',
      blocoPredio: 'Bloco A',
      andar: 'Térreo',
      pontoReferencia: null,
      codigoEtiquetaQr: null,
      ativo: true,
    });
    repo1.categorias.push({
      id: categoriaId,
      unidadeId,
      nome: 'Climatização',
      descricao: null,
      corHex: '#0284C7',
      icone: 'wind',
      slaAtendimentoHoras: 4,
      slaResolucaoHoras: 24,
      ativo: true,
    });
    repo1.prioridades.push({
      id: prioridadeId,
      codigo: 'ALTA',
      nome: 'Alta',
      nivelPeso: 3,
      slaReferenciaHoras: 8,
      corHex: '#EA580C',
      padraoAbertura: false,
      ativo: true,
    });

    repo1.usuarios.set(solId, {
      id: solId,
      sn: '7000001',
      nome: 'Maria Solicitante',
      email: 'maria@empresa.com',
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
      sn: '7000002',
      nome: 'João Técnico',
      email: 'joao@empresa.com',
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
      sn: '7000003',
      nome: 'Carla Gestora',
      email: 'carla@empresa.com',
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

    repo1.tokens.set('tk-sol', solId);
    repo1.tokens.set('tk-tec', tecId);
    repo1.tokens.set('tk-ges', gesId);

    const env = loadEnv({
      NODE_ENV: 'test',
      PORT: '3399',
      HOST: '127.0.0.1',
      CORS_ORIGINS: 'http://localhost:3000',
    });

    app = await buildApp({
      env,
      logger: false,
      repository: repo1,
      fase2Repository: repo2,
      fase3Repository: repo3,
      fase4Repository: repo4,
      fase5Repository: repo5,
      fase6Repository: repo6,
      emailService,
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('percorre o ciclo completo de ponta a ponta sem falhas', async () => {
    // 1. Healthcheck
    const health = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
    });
    expect(health.statusCode).toBe(200);
    expect(health.json().status).toBe('ok');

    // 2. Solicitante abre solicitação
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/solicitacoes',
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        unidadeId,
        setorId,
        localId,
        titulo: 'Ar-condicionado pingando na recepção',
        descricao: 'Água escorrendo pela parede próxima ao balcão.',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const solicitacaoId = createRes.json().solicitacao.id as string;
    const protocolo = createRes.json().solicitacao.protocolo as string;

    // 3. Gestor realiza triagem
    const triagemRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/solicitacoes/${solicitacaoId}/triagem`,
      headers: { authorization: 'Bearer tk-ges' },
      payload: {
        categoriaId,
        prioridadeId,
        responsavelId: tecId,
        statusNovo: 'AGUARDANDO_ATENDIMENTO',
        statusEsperado: 'ABERTA',
      },
    });
    expect(triagemRes.statusCode).toBe(200);
    expect(triagemRes.json().status).toBe('AGUARDANDO_ATENDIMENTO');

    // 4. Técnico inicia execução, comenta (público + interno) e conclui com material
    const startRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/transicao`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        statusNovo: 'EM_EXECUCAO',
        statusEsperado: 'AGUARDANDO_ATENDIMENTO',
      },
    });
    expect(startRes.statusCode).toBe(200);

    const pubComment = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        mensagem: 'Iniciando desobstrução do dreno.',
        interno: false,
      },
    });
    expect(pubComment.statusCode).toBe(201);

    const intComment = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        mensagem: 'Nota interna: bandeja oxidada, monitorar próxima preventiva.',
        interno: true,
      },
    });
    expect(intComment.statusCode).toBe(201);

    const concluirRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/concluir`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        diagnosticoTecnico: 'Dreno obstruído por poeira acumulada.',
        solucaoAplicada: 'Limpeza do dreno e higienização da bandeja.',
        tempoEfetivoMinutos: 40,
        materiais: [
          {
            descricaoMaterial: 'Mangueira cristal 3/4',
            quantidade: 2,
            unidadeMedida: 'M',
          },
        ],
      },
    });
    expect(concluirRes.statusCode).toBe(200);
    expect(concluirRes.json().status).toBe('CONCLUIDA');

    // 5. Solicitante vê apenas comentário público, recebe notificações e reabre
    const commentsSol = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(commentsSol.statusCode).toBe(200);
    expect(commentsSol.json().comentarios).toHaveLength(1);
    expect(commentsSol.json().comentarios[0].interno).toBe(false);

    const notifSol = await app.inject({
      method: 'GET',
      url: '/api/v1/notificacoes',
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(notifSol.statusCode).toBe(200);
    expect(notifSol.json().notificacoes.length).toBeGreaterThanOrEqual(1);

    const reopenRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/transicao`,
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        statusNovo: 'REABERTA',
        statusEsperado: 'CONCLUIDA',
        justificativa: 'Voltou a pingar após 1 hora de uso.',
      },
    });
    expect(reopenRes.statusCode).toBe(200);
    expect(reopenRes.json().status).toBe('REABERTA');

    // 6. Gestor consulta Dashboard (KPIs) e exporta CSV
    const dashRes = await app.inject({
      method: 'GET',
      url: `/api/v1/relatorios/dashboard?unidadeId=${unidadeId}`,
      headers: { authorization: 'Bearer tk-ges' },
    });
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.json().indicadores.totalSolicitacoes).toBe(1);
    expect(dashRes.json().indicadores.solicitacoesAbertas).toBe(1);

    const csvRes = await app.inject({
      method: 'GET',
      url: `/api/v1/relatorios/exportar.csv?unidadeId=${unidadeId}`,
      headers: { authorization: 'Bearer tk-ges' },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.body.startsWith('\uFEFFProtocolo;')).toBe(true);
    expect(csvRes.body).toContain(protocolo);
  });
});
