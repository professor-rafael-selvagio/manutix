import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';
import { InMemoryFase3Repository } from '../repositories/fase3-repository.js';

describe('Fase 3 — Máquina de Estados, Triagem, Concorrência e Reabertura', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  const repo3 = new InMemoryFase3Repository(repo1, repo2);
  let app: Awaited<ReturnType<typeof buildApp>>;

  const unidadeAId = '11111111-1111-4111-8111-111111111111';
  const unidadeBId = '22222222-2222-4222-8222-222222222222';
  const setorId = '33333333-3333-4333-8333-333333333333';
  const localId = '44444444-4444-4444-8444-444444444444';

  const solId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const tecId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const gestorAId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const gestorBId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  beforeAll(async () => {
    repo1.unidades.push(
      {
        id: unidadeAId,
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
      },
      {
        id: unidadeBId,
        codigo: 'FILIAL',
        nome: 'Filial',
        cnpjIdentificador: null,
        endereco: null,
        cidade: 'Campinas',
        uf: 'SP',
        dominiosEmailPermitidos: [],
        configuracoesJson: {
          permitir_auto_atribuicao: true,
          exigir_foto_conclusao: false,
        },
        ativo: true,
      },
    );
    repo1.setores.push({
      id: setorId,
      unidadeId: unidadeAId,
      nome: 'Operacional',
      sigla: 'OPE',
      descricao: null,
      ativo: true,
    });
    repo1.locais.push({
      id: localId,
      unidadeId: unidadeAId,
      setorId,
      nome: 'Auditório',
      blocoPredio: null,
      andar: null,
      pontoReferencia: null,
      codigoEtiquetaQr: null,
      ativo: true,
    });

    const mkUser = (
      id: string,
      sn: string,
      nome: string,
      unidade: string,
      perfil: 'SOLICITANTE' | 'MANUTENCAO' | 'GESTOR',
    ) => ({
      id,
      sn,
      nome,
      email: `${sn}@empresa.com.br`,
      telefone: null,
      cargo: null,
      ativo: true,
      vinculos: [
        {
          id: `v-${id}`,
          unidadeId: unidade,
          unidadeCodigo: unidade === unidadeAId ? 'MATRIZ' : 'FILIAL',
          unidadeNome: unidade === unidadeAId ? 'Unidade Matriz' : 'Filial',
          perfil,
          ativo: true,
        },
      ],
    });

    repo1.usuarios.set(solId, mkUser(solId, '2000001', 'Solicitante', unidadeAId, 'SOLICITANTE'));
    repo1.usuarios.set(tecId, mkUser(tecId, '2000002', 'Técnico', unidadeAId, 'MANUTENCAO'));
    repo1.usuarios.set(gestorAId, mkUser(gestorAId, '2000003', 'Gestor A', unidadeAId, 'GESTOR'));
    repo1.usuarios.set(gestorBId, mkUser(gestorBId, '2000004', 'Gestor B', unidadeBId, 'GESTOR'));

    repo1.tokens.set('tk-sol', solId);
    repo1.tokens.set('tk-tec', tecId);
    repo1.tokens.set('tk-gestor-a', gestorAId);
    repo1.tokens.set('tk-gestor-b', gestorBId);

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
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('bloqueia listagem da central para Solicitante e Gestor de outra Unidade (403)', async () => {
    const resSol = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes?unidadeId=${unidadeAId}`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(resSol.statusCode).toBe(403);

    const resGestorB = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes?unidadeId=${unidadeAId}`,
      headers: { authorization: 'Bearer tk-gestor-b' },
    });
    expect(resGestorB.statusCode).toBe(403);
  });

  it('executa triagem, bloqueia transição inválida (422), detecta conflito (409) e permite reabertura sem prazo', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/solicitacoes',
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        unidadeId: unidadeAId,
        setorId,
        localId,
        titulo: 'Ar-condicionado sem gelar',
        descricao: 'O aparelho do auditório liga mas não resfria.',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const id = createRes.json().solicitacao.id as string;

    // Transição inválida ABERTA -> CONCLUIDA (422)
    const invalidRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-gestor-a' },
      payload: { statusNovo: 'CONCLUIDA', statusEsperado: 'ABERTA' },
    });
    expect(invalidRes.statusCode).toBe(422);

    // Triagem do Gestor: define prioridade URGENTE, atribui Técnico e avança para AGUARDANDO_ATENDIMENTO
    const triagemRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/solicitacoes/${id}/triagem`,
      headers: { authorization: 'Bearer tk-gestor-a' },
      payload: {
        prioridadeId: 'aaaa4444-4444-4444-8444-444444444444',
        responsavelId: tecId,
        statusNovo: 'AGUARDANDO_ATENDIMENTO',
        statusEsperado: 'ABERTA',
      },
    });
    expect(triagemRes.statusCode).toBe(200);
    expect(triagemRes.json().status).toBe('AGUARDANDO_ATENDIMENTO');

    // Optimistic locking: enviar statusEsperado='ABERTA' desatualizado retorna 409
    const conflictRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { statusNovo: 'EM_EXECUCAO', statusEsperado: 'ABERTA' },
    });
    expect(conflictRes.statusCode).toBe(409);

    // Técnico inicia e conclui
    const execRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        statusNovo: 'EM_EXECUCAO',
        statusEsperado: 'AGUARDANDO_ATENDIMENTO',
      },
    });
    expect(execRes.statusCode).toBe(200);

    const conclRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { statusNovo: 'CONCLUIDA', statusEsperado: 'EM_EXECUCAO' },
    });
    expect(conclRes.statusCode).toBe(200);

    // Solicitante autor reabre sem prazo (com justificativa obrigatória)
    const reabrirRes = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${id}/transicao`,
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        statusNovo: 'REABERTA',
        justificativa: 'O problema retornou após 1 dia.',
        statusEsperado: 'CONCLUIDA',
      },
    });
    expect(reabrirRes.statusCode).toBe(200);
    expect(reabrirRes.json().status).toBe('REABERTA');
    expect(reabrirRes.json().reabertaContagem).toBe(1);
  });
});
