import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';
import { InMemoryFase3Repository } from '../repositories/fase3-repository.js';
import { InMemoryFase4Repository } from '../repositories/fase4-repository.js';

describe('Fase 4 — Atendimento em Campo, Materiais, Conclusão e Ciclos após Reabertura', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  const repo3 = new InMemoryFase3Repository(repo1, repo2);
  const repo4 = new InMemoryFase4Repository(repo1, repo2, repo3);
  let app: Awaited<ReturnType<typeof buildApp>>;

  const unidadeId = '11111111-1111-4111-8111-111111111111';
  const setorId = '22222222-2222-4222-8222-222222222222';
  const localId = '33333333-3333-4333-8333-333333333333';
  const solId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const tecId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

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
      nome: 'Operacional',
      sigla: 'OPE',
      descricao: null,
      ativo: true,
    });
    repo1.locais.push({
      id: localId,
      unidadeId,
      setorId,
      nome: 'Sala 101',
      blocoPredio: null,
      andar: null,
      pontoReferencia: null,
      codigoEtiquetaQr: null,
      ativo: true,
    });

    repo1.usuarios.set(solId, {
      id: solId,
      sn: '3000001',
      nome: 'Solicitante',
      email: 'sol@empresa.com.br',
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
      sn: '3000002',
      nome: 'Técnico Campo',
      email: 'tec@empresa.com.br',
      telefone: null,
      cargo: 'Eletricista',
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

    repo1.tokens.set('tk-sol', solId);
    repo1.tokens.set('tk-tec', tecId);

    const env = loadEnv({
      NODE_ENV: 'test',
      PORT: '3333',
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
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloqueia fila para Solicitante, permite técnico assumir, exige diagnóstico na conclusão e preserva múltiplos ciclos', async () => {
    // Solicitante não acessa fila técnica (403)
    const filaForbidden = await app.inject({
      method: 'GET',
      url: `/api/v1/manutencao/fila?unidadeId=${unidadeId}&aba=DISPONIVEIS`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(filaForbidden.statusCode).toBe(403);

    // Abre solicitação
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/solicitacoes',
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        unidadeId,
        setorId,
        localId,
        titulo: 'Tomada sem energia na Sala 101',
        descricao: 'A tomada próxima ao quadro branco parou de funcionar.',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const id = createRes.json().solicitacao.id as string;

    // Técnico vê na aba DISPONIVEIS e assume já iniciando execução
    const filaDisp = await app.inject({
      method: 'GET',
      url: `/api/v1/manutencao/fila?unidadeId=${unidadeId}&aba=DISPONIVEIS`,
      headers: { authorization: 'Bearer tk-tec' },
    });
    expect(filaDisp.statusCode).toBe(200);
    expect(filaDisp.json().solicitacoes).toHaveLength(1);

    const assumirRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/assumir`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { iniciarExecucao: true },
    });
    expect(assumirRes.statusCode).toBe(200);
    expect(assumirRes.json().status).toBe('EM_EXECUCAO');

    // Tentativa de concluir sem diagnóstico/solução falha (400)
    const badConcluir = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/concluir`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { diagnosticoTecnico: '', solucaoAplicada: '' },
    });
    expect(badConcluir.statusCode).toBe(400);

    // 1ª Conclusão válida com material
    const concluir1 = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/concluir`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        diagnosticoTecnico: 'Fio fase solto no borne da tomada',
        solucaoAplicada: 'Reaperto dos bornes e teste de tensão 127V',
        tempoEfetivoMinutos: 25,
        materiais: [
          {
            descricaoMaterial: 'Tomada 10A 2P+T',
            quantidade: 1,
            unidadeMedida: 'UN',
          },
        ],
      },
    });
    expect(concluir1.statusCode).toBe(200);
    expect(concluir1.json().status).toBe('CONCLUIDA');

    // Autocomplete retorna o material registrado
    const sugRes = await app.inject({
      method: 'GET',
      url: `/api/v1/unidades/${unidadeId}/materiais-sugestoes?q=Tomada`,
      headers: { authorization: 'Bearer tk-tec' },
    });
    expect(sugRes.statusCode).toBe(200);
    expect(sugRes.json().sugestoes[0].descricaoMaterial).toBe('Tomada 10A 2P+T');

    // Solicitante reabre e Técnico executa 2º ciclo
    await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        statusNovo: 'REABERTA',
        justificativa: 'Voltou a falhar ao ligar o projetor.',
        statusEsperado: 'CONCLUIDA',
      },
    });

    await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { statusNovo: 'EM_EXECUCAO', statusEsperado: 'REABERTA' },
    });

    await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/concluir`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        diagnosticoTecnico: 'Módulo da tomada com folga mecânica interna',
        solucaoAplicada: 'Substituição completa do conjunto de tomada',
        materiais: [],
      },
    });

    // Solicitante consulta e vê os 2 ciclos preservados
    const servicosRes = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${id}/servicos`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(servicosRes.statusCode).toBe(200);
    expect(servicosRes.json().servicos).toHaveLength(2);
  });
});
