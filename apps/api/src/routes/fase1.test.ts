import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { InMemoryFase1Repository } from '../repositories/fase1-repository.js';

describe('Fase 1 — Auth, Auto-Cadastro SN, RBAC e Isolamento Multi-Unidade', () => {
  const repo = new InMemoryFase1Repository();
  let app: Awaited<ReturnType<typeof buildApp>>;

  const unidadeAId = '11111111-1111-4111-8111-111111111111';
  const unidadeBId = '22222222-2222-4222-8222-222222222222';
  const gestorAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const solicitanteAId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const inativoId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

  beforeAll(async () => {
    repo.unidades.push(
      {
        id: unidadeAId,
        codigo: 'MATRIZ',
        nome: 'Unidade Matriz',
        cnpjIdentificador: null,
        endereco: null,
        cidade: 'São Paulo',
        uf: 'SP',
        dominiosEmailPermitidos: ['empresa.com.br'],
        configuracoesJson: {
          permitir_auto_atribuicao: true,
          exigir_foto_conclusao: false,
        },
        ativo: true,
      },
      {
        id: unidadeBId,
        codigo: 'FILIAL-RJ',
        nome: 'Filial Rio',
        cnpjIdentificador: null,
        endereco: null,
        cidade: 'Rio de Janeiro',
        uf: 'RJ',
        dominiosEmailPermitidos: [],
        configuracoesJson: {
          permitir_auto_atribuicao: true,
          exigir_foto_conclusao: false,
        },
        ativo: true,
      },
    );

    repo.usuarios.set(gestorAId, {
      id: gestorAId,
      sn: '0000001',
      nome: 'Gestor Matriz',
      email: 'gestor@empresa.com.br',
      telefone: null,
      cargo: 'Coordenador',
      ativo: true,
      vinculos: [
        {
          id: 'dddd1111-1111-4111-8111-111111111111',
          unidadeId: unidadeAId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'GESTOR',
          ativo: true,
        },
      ],
    });

    repo.usuarios.set(solicitanteAId, {
      id: solicitanteAId,
      sn: '0000002',
      nome: 'Colaborador Solicitante',
      email: 'colab@empresa.com.br',
      telefone: null,
      cargo: 'Analista',
      ativo: true,
      vinculos: [
        {
          id: 'dddd2222-2222-4222-8222-222222222222',
          unidadeId: unidadeAId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'SOLICITANTE',
          ativo: true,
        },
      ],
    });

    repo.usuarios.set(inativoId, {
      id: inativoId,
      sn: '0000003',
      nome: 'Conta Inativa',
      email: 'inativo@empresa.com.br',
      telefone: null,
      cargo: null,
      ativo: false,
      vinculos: [
        {
          id: 'dddd3333-3333-4333-8333-333333333333',
          unidadeId: unidadeAId,
          unidadeCodigo: 'MATRIZ',
          unidadeNome: 'Unidade Matriz',
          perfil: 'SOLICITANTE',
          ativo: true,
        },
      ],
    });

    repo.tokens.set('token-gestor-a', gestorAId);
    repo.tokens.set('token-solicitante-a', solicitanteAId);
    repo.tokens.set('token-inativo', inativoId);

    const env = loadEnv({
      NODE_ENV: 'test',
      PORT: '3333',
      HOST: '127.0.0.1',
      CORS_ORIGINS: 'http://localhost:3000',
    });

    app = await buildApp({ env, logger: false, repository: repo });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('valida auto-cadastro com SN de 7 dígitos, duplicidade e domínio corporativo', async () => {
    const okRes = await app.inject({
      method: 'POST',
      url: '/api/v1/public/validar-autocadastro',
      payload: {
        sn: '1234567',
        email: 'novo@empresa.com.br',
        unidadeId: unidadeAId,
      },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json()).toEqual({ valido: true, erro: null });

    const dupSnRes = await app.inject({
      method: 'POST',
      url: '/api/v1/public/validar-autocadastro',
      payload: {
        sn: '0000001',
        email: 'outro@empresa.com.br',
        unidadeId: unidadeAId,
      },
    });
    expect(dupSnRes.statusCode).toBe(200);
    expect(dupSnRes.json().valido).toBe(false);

    const badDomainRes = await app.inject({
      method: 'POST',
      url: '/api/v1/public/validar-autocadastro',
      payload: {
        sn: '7654321',
        email: 'pessoal@gmail.com',
        unidadeId: unidadeAId,
      },
    });
    expect(badDomainRes.statusCode).toBe(200);
    expect(badDomainRes.json().valido).toBe(false);
  });

  it('retorna 401 sem token e 403 para usuário inativo', async () => {
    const noAuth = await app.inject({ method: 'GET', url: '/api/v1/me' });
    expect(noAuth.statusCode).toBe(401);

    const inactive = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: 'Bearer token-inativo' },
    });
    expect(inactive.statusCode).toBe(403);
  });

  it('bloqueia SOLICITANTE (403) em rotas administrativas e permite leitura do próprio perfil', async () => {
    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: 'Bearer token-solicitante-a' },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.sn).toBe('0000002');

    const createSetor = await app.inject({
      method: 'POST',
      url: '/api/v1/setores',
      headers: { authorization: 'Bearer token-solicitante-a' },
      payload: { unidadeId: unidadeAId, nome: 'Setor Proibido' },
    });
    expect(createSetor.statusCode).toBe(403);

    const listUsers = await app.inject({
      method: 'GET',
      url: `/api/v1/usuarios?unidadeId=${unidadeAId}`,
      headers: { authorization: 'Bearer token-solicitante-a' },
    });
    expect(listUsers.statusCode).toBe(403);
  });

  it('impede IDOR entre Unidades: Gestor da Unidade A recebe 403 na Unidade B', async () => {
    const createSetorB = await app.inject({
      method: 'POST',
      url: '/api/v1/setores',
      headers: { authorization: 'Bearer token-gestor-a' },
      payload: { unidadeId: unidadeBId, nome: 'Setor Invasor' },
    });
    expect(createSetorB.statusCode).toBe(403);

    const listUsersB = await app.inject({
      method: 'GET',
      url: `/api/v1/usuarios?unidadeId=${unidadeBId}`,
      headers: { authorization: 'Bearer token-gestor-a' },
    });
    expect(listUsersB.statusCode).toBe(403);
  });

  it('executa CRUD completo de Setor, Local, Categoria e Vínculo de Usuário para o Gestor da Unidade A', async () => {
    const setorRes = await app.inject({
      method: 'POST',
      url: '/api/v1/setores',
      headers: { authorization: 'Bearer token-gestor-a' },
      payload: { unidadeId: unidadeAId, nome: 'Laboratórios', sigla: 'LAB' },
    });
    expect(setorRes.statusCode).toBe(201);
    const setorId = setorRes.json().setor.id as string;

    const localRes = await app.inject({
      method: 'POST',
      url: '/api/v1/locais',
      headers: { authorization: 'Bearer token-gestor-a' },
      payload: {
        unidadeId: unidadeAId,
        setorId,
        nome: 'Lab Química 02',
        andar: '2º Andar',
      },
    });
    expect(localRes.statusCode).toBe(201);

    const catRes = await app.inject({
      method: 'POST',
      url: '/api/v1/categorias',
      headers: { authorization: 'Bearer token-gestor-a' },
      payload: {
        unidadeId: unidadeAId,
        nome: 'Automação Predial',
        corHex: '#4F46E5',
      },
    });
    expect(catRes.statusCode).toBe(201);

    const vinculoRes = await app.inject({
      method: 'POST',
      url: `/api/v1/usuarios/${solicitanteAId}/vinculos`,
      headers: { authorization: 'Bearer token-gestor-a' },
      payload: { unidadeId: unidadeAId, perfil: 'MANUTENCAO' },
    });
    expect(vinculoRes.statusCode).toBe(201);
    expect(vinculoRes.json().vinculo.perfil).toBe('MANUTENCAO');
  });
});
