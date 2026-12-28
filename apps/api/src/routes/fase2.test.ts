import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';
import { InMemoryFase2Repository } from '../repositories/fase2-repository.js';

describe('Fase 2 — Solicitações, Protocolo, Anti-IDOR e Limites de Mídia (D5)', () => {
  const repo1 = new InMemoryFase1Repository();
  const repo2 = new InMemoryFase2Repository();
  let app: Awaited<ReturnType<typeof buildApp>>;

  const unidadeId = '11111111-1111-4111-8111-111111111111';
  const setorId = '22222222-2222-4222-8222-222222222222';
  const localId = '33333333-3333-4333-8333-333333333333';
  const solAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const solBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const gestorId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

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

    const mkUser = (
      id: string,
      sn: string,
      nome: string,
      perfil: 'SOLICITANTE' | 'GESTOR',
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
          unidadeId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil,
          ativo: true,
        },
      ],
    });

    repo1.usuarios.set(solAId, mkUser(solAId, '1000001', 'Solicitante A', 'SOLICITANTE'));
    repo1.usuarios.set(solBId, mkUser(solBId, '1000002', 'Solicitante B', 'SOLICITANTE'));
    repo1.usuarios.set(gestorId, mkUser(gestorId, '1000003', 'Gestor', 'GESTOR'));

    repo1.tokens.set('token-sol-a', solAId);
    repo1.tokens.set('token-sol-b', solBId);
    repo1.tokens.set('token-gestor', gestorId);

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
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('cria solicitação com protocolo MNX, histórico inicial e alerta de local aberto', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/solicitacoes',
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        unidadeId,
        setorId,
        localId,
        titulo: 'Lâmpada piscando na recepção',
        descricao: 'A luminária próxima à porta de entrada está piscando sem parar.',
      },
    });

    expect(createRes.statusCode).toBe(201);
    const sol = createRes.json().solicitacao;
    expect(sol.protocolo).toMatch(/^MNX-\d{4}-\d{6}$/);
    expect(sol.status).toBe('ABERTA');
    expect(sol.historico).toHaveLength(1);
    expect(sol.historico[0].statusNovo).toBe('ABERTA');

    // Alerta de chamados abertos no mesmo local (D3)
    const alertRes = await app.inject({
      method: 'GET',
      url: `/api/v1/locais/${localId}/abertas`,
      headers: { authorization: 'Bearer token-sol-b' },
    });
    expect(alertRes.statusCode).toBe(200);
    expect(alertRes.json().totalAbertas).toBe(1);
  });

  it('bloqueia acesso IDOR de outro solicitante e libera para o Gestor da unidade', async () => {
    const solicitacaoId = repo2.solicitacoes[0]!.id;

    const idorRes = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${solicitacaoId}`,
      headers: { authorization: 'Bearer token-sol-b' },
    });
    expect(idorRes.statusCode).toBe(403);

    const gestorRes = await app.inject({
      method: 'GET',
      url: `/api/v1/solicitacoes/${solicitacaoId}`,
      headers: { authorization: 'Bearer token-gestor' },
    });
    expect(gestorRes.statusCode).toBe(200);
    expect(gestorRes.json().solicitacao.id).toBe(solicitacaoId);
  });

  it('impõe limites rígidos de mídia D5 (máx. 5 fotos e 1 vídeo <= 30s / 48 MB)', async () => {
    const solicitacaoId = repo2.solicitacoes[0]!.id;

    // Registrar 5 fotos
    for (let i = 1; i <= 5; i += 1) {
      const presign = await app.inject({
        method: 'POST',
        url: '/api/v1/midia/presign-upload',
        headers: { authorization: 'Bearer token-sol-a' },
        payload: {
          solicitacaoId,
          contexto: 'ABERTURA',
          nomeOriginal: `foto-${i}.webp`,
          mimeType: 'image/webp',
          tamanhoBytes: 350 * 1024,
        },
      });
      expect(presign.statusCode).toBe(200);

      const reg = await app.inject({
        method: 'POST',
        url: `/api/v1/solicitacoes/${solicitacaoId}/anexos`,
        headers: { authorization: 'Bearer token-sol-a' },
        payload: {
          contexto: 'ABERTURA',
          tipoArquivo: 'IMAGEM',
          chaveStorage: presign.json().chaveStorage,
          nomeOriginal: `foto-${i}.webp`,
          mimeType: 'image/webp',
          tamanhoBytes: 350 * 1024,
        },
      });
      expect(reg.statusCode).toBe(201);
    }

    // 6ª foto deve ser bloqueada com 422
    const sextaFoto = await app.inject({
      method: 'POST',
      url: '/api/v1/midia/presign-upload',
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        solicitacaoId,
        contexto: 'ABERTURA',
        nomeOriginal: 'foto-6.webp',
        mimeType: 'image/webp',
        tamanhoBytes: 200 * 1024,
      },
    });
    expect(sextaFoto.statusCode).toBe(422);

    // 1º vídeo válido (20s, 12MB)
    const video1Presign = await app.inject({
      method: 'POST',
      url: '/api/v1/midia/presign-upload',
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        solicitacaoId,
        contexto: 'ABERTURA',
        nomeOriginal: 'curto.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 12 * 1024 * 1024,
        duracaoSegundos: 20,
      },
    });
    expect(video1Presign.statusCode).toBe(200);

    const video1Reg = await app.inject({
      method: 'POST',
      url: `/api/v1/solicitacoes/${solicitacaoId}/anexos`,
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        contexto: 'ABERTURA',
        tipoArquivo: 'VIDEO',
        chaveStorage: video1Presign.json().chaveStorage,
        nomeOriginal: 'curto.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 12 * 1024 * 1024,
        duracaoSegundos: 20,
      },
    });
    expect(video1Reg.statusCode).toBe(201);

    // 2º vídeo deve ser bloqueado com 422
    const video2Presign = await app.inject({
      method: 'POST',
      url: '/api/v1/midia/presign-upload',
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        solicitacaoId,
        contexto: 'ABERTURA',
        nomeOriginal: 'segundo.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 5 * 1024 * 1024,
        duracaoSegundos: 10,
      },
    });
    expect(video2Presign.statusCode).toBe(422);

    // Vídeo > 30s deve retornar 400
    const videoLongo = await app.inject({
      method: 'POST',
      url: '/api/v1/midia/presign-upload',
      headers: { authorization: 'Bearer token-sol-a' },
      payload: {
        solicitacaoId,
        contexto: 'ABERTURA',
        nomeOriginal: 'longo.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 5 * 1024 * 1024,
        duracaoSegundos: 45,
      },
    });
    expect(videoLongo.statusCode).toBe(400);
  });
});
