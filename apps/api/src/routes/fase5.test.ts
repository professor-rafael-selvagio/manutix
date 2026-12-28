import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { NoopEmailService } from '../lib/mailer.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';
import { InMemoryFase5Repository } from '../repositories/fase5-repository.js';

describe('Fase 5 — Isolamento de Comentários Internos, Notificações e E-mail', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  const repo5 = new InMemoryFase5Repository(repo1, repo2);
  const emailService = new NoopEmailService();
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
      nome: 'Administrativo',
      sigla: 'ADM',
      descricao: null,
      ativo: true,
    });
    repo1.locais.push({
      id: localId,
      unidadeId,
      setorId,
      nome: 'Recepção',
      blocoPredio: null,
      andar: null,
      pontoReferencia: null,
      codigoEtiquetaQr: null,
      ativo: true,
    });

    repo1.usuarios.set(solId, {
      id: solId,
      sn: '4000001',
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
      sn: '4000002',
      nome: 'Técnico',
      email: 'tec@empresa.com.br',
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
      fase5Repository: repo5,
      emailService,
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('isola notas internas do Solicitante e dispara notificações In-App e E-mail para comentários públicos', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/solicitacoes',
      headers: { authorization: 'Bearer tk-sol' },
      payload: {
        unidadeId,
        setorId,
        localId,
        titulo: 'Porta com fechadura travando',
        descricao: 'A maçaneta da recepção está dura para girar.',
      },
    });
    const solicitacaoId = createRes.json().solicitacao.id as string;

    // Solicitante não pode criar nota interna (403)
    const solInternalAttempt = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-sol' },
      payload: { mensagem: 'Tentativa interna', interno: true },
    });
    expect(solInternalAttempt.statusCode).toBe(403);

    // Técnico cria 1 nota interna e 1 comentário público
    const tecInterno = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: { mensagem: 'Nota interna: cilindro desgastado.', interno: true },
    });
    expect(tecInterno.statusCode).toBe(201);

    const tecPublico = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-tec' },
      payload: {
        mensagem: 'Estamos substituindo a fechadura ainda hoje.',
        interno: false,
      },
    });
    expect(tecPublico.statusCode).toBe(201);

    // Solicitante vê apenas o comentário público (1 item)
    const solComments = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(solComments.statusCode).toBe(200);
    expect(solComments.json().comentarios).toHaveLength(1);
    expect(solComments.json().comentarios[0].interno).toBe(false);

    // Técnico vê ambos (2 itens)
    const tecComments = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${solicitacaoId}/comentarios`,
      headers: { authorization: 'Bearer tk-tec' },
    });
    expect(tecComments.json().comentarios).toHaveLength(2);

    // E-mail enviado apenas para o comentário público
    expect(emailService.sent).toHaveLength(1);

    // Notificação In-App gerada para o Solicitante e marcável como lida
    const notifRes = await app.inject({
      method: 'GET',
      url: '/api/v1/notificacoes',
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(notifRes.statusCode).toBe(200);
    expect(notifRes.json().naoLidas).toBe(1);

    const notifId = notifRes.json().notificacoes[0].id as string;
    const readRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/notificacoes/${notifId}/lida`,
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(readRes.statusCode).toBe(200);

    const afterRead = await app.inject({
      method: 'GET',
      url: '/api/v1/notificacoes',
      headers: { authorization: 'Bearer tk-sol' },
    });
    expect(afterRead.json().naoLidas).toBe(0);
  });
});
