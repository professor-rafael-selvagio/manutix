import { describe, expect, it } from 'vitest';
import {
  MEDIA_LIMITS,
  PRIORITY_CODES,
  REQUEST_STATUSES,
  USER_ROLES,
} from './constants.js';
import {
  AutoRegisterInputSchema,
  CategoriaCreateSchema,
  ComentarioCreateSchema,
  ConcluirSolicitacaoSchema,
  HealthResponseSchema,
  MediaPresignRequestSchema,
  PriorityCodeSchema,
  RequestStatusSchema,
  SnSchema,
  SolicitacaoCreateSchema,
  UnidadeCreateSchema,
  UserRoleSchema,
  UsuarioVinculoCreateSchema,
} from './schemas.js';

describe('@manutix/shared schemas and constants', () => {
  it('valida SN de exatamente 7 dígitos numéricos', () => {
    expect(SnSchema.safeParse('0123456').success).toBe(true);
    expect(SnSchema.safeParse('9876543').success).toBe(true);

    expect(SnSchema.safeParse('123456').success).toBe(false);
    expect(SnSchema.safeParse('12345678').success).toBe(false);
    expect(SnSchema.safeParse('123456a').success).toBe(false);
    expect(SnSchema.safeParse('123 456').success).toBe(false);
  });

  it('define os 8 estados oficiais da solicitação', () => {
    expect(REQUEST_STATUSES).toHaveLength(8);
    for (const status of REQUEST_STATUSES) {
      expect(RequestStatusSchema.safeParse(status).success).toBe(true);
    }
  });

  it('define os 3 perfis e 4 prioridades obrigatórias', () => {
    expect(USER_ROLES).toHaveLength(3);
    for (const role of USER_ROLES) {
      expect(UserRoleSchema.safeParse(role).success).toBe(true);
    }

    expect(PRIORITY_CODES).toHaveLength(4);
    for (const priority of PRIORITY_CODES) {
      expect(PriorityCodeSchema.safeParse(priority).success).toBe(true);
    }
  });

  it('respeita os limites de mídia aprovados (D5)', () => {
    expect(MEDIA_LIMITS.MAX_IMAGES_PER_STAGE).toBe(5);
    expect(MEDIA_LIMITS.TARGET_COMPRESSED_IMAGE_BYTES).toBe(500 * 1024);
    expect(MEDIA_LIMITS.MAX_VIDEOS_PER_STAGE).toBe(1);
    expect(MEDIA_LIMITS.MAX_VIDEO_DURATION_SECONDS).toBe(30);
    expect(MEDIA_LIMITS.MAX_VIDEO_SIZE_BYTES_CLIENT).toBe(48 * 1024 * 1024);
    expect(MEDIA_LIMITS.MAX_VIDEO_SIZE_BYTES_STORAGE).toBe(50 * 1024 * 1024);
  });

  it('valida o contrato de /api/v1/health', () => {
    const valid = HealthResponseSchema.safeParse({
      status: 'ok',
      service: 'manutix-api',
      version: '0.1.0',
      environment: 'test',
      timestamp: new Date().toISOString(),
      supabase: 'unconfigured',
    });
    expect(valid.success).toBe(true);
  });

  it('valida contratos da Fase 1 (AutoCadastro, Unidade, Categoria e Vínculo)', () => {
    const uuid = '11111111-1111-4111-8111-111111111111';

    expect(
      AutoRegisterInputSchema.safeParse({
        nome: 'Rafael Silva',
        email: 'rafael@empresa.com.br',
        sn: '0045123',
        unidadeId: uuid,
        password: 'SenhaSegura123',
      }).success,
    ).toBe(true);

    expect(
      AutoRegisterInputSchema.safeParse({
        nome: 'Rafael Silva',
        email: 'rafael@empresa.com.br',
        sn: '12345',
        unidadeId: uuid,
        password: 'SenhaSegura123',
      }).success,
    ).toBe(false);

    const unidadeParsed = UnidadeCreateSchema.parse({
      codigo: 'filial-sp',
      nome: 'Filial São Paulo',
      uf: 'sp',
      dominiosEmailPermitidos: ['Empresa.COM.BR'],
    });
    expect(unidadeParsed.codigo).toBe('FILIAL-SP');
    expect(unidadeParsed.uf).toBe('SP');
    expect(unidadeParsed.dominiosEmailPermitidos).toEqual(['empresa.com.br']);

    expect(
      CategoriaCreateSchema.safeParse({
        nome: 'Refrigeração',
        corHex: '#0EA5E9',
      }).success,
    ).toBe(true);

    expect(
      UsuarioVinculoCreateSchema.safeParse({
        unidadeId: uuid,
        perfil: 'MANUTENCAO',
      }).success,
    ).toBe(true);
  });

  it('valida contratos da Fase 2 (Abertura de Solicitação e Travas de Mídia D5)', () => {
    const uuid = '11111111-1111-4111-8111-111111111111';

    expect(
      SolicitacaoCreateSchema.safeParse({
        unidadeId: uuid,
        setorId: uuid,
        localId: uuid,
        categoriaId: null,
        titulo: 'Torneira pingando no banheiro',
        descricao: 'A torneira da pia central não fecha completamente.',
      }).success,
    ).toBe(true);

    expect(
      MediaPresignRequestSchema.safeParse({
        solicitacaoId: uuid,
        contexto: 'ABERTURA',
        nomeOriginal: 'vazamento.webp',
        mimeType: 'image/webp',
        tamanhoBytes: 420 * 1024,
      }).success,
    ).toBe(true);

    // Vídeo acima de 30s deve falhar
    expect(
      MediaPresignRequestSchema.safeParse({
        solicitacaoId: uuid,
        contexto: 'ABERTURA',
        nomeOriginal: 'video.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 10 * 1024 * 1024,
        duracaoSegundos: 31,
      }).success,
    ).toBe(false);

    // Vídeo acima de 48 MB deve falhar
    expect(
      MediaPresignRequestSchema.safeParse({
        solicitacaoId: uuid,
        contexto: 'ABERTURA',
        nomeOriginal: 'video.mp4',
        mimeType: 'video/mp4',
        tamanhoBytes: 49 * 1024 * 1024,
        duracaoSegundos: 15,
      }).success,
    ).toBe(false);

    // MIME não permitido deve falhar
    expect(
      MediaPresignRequestSchema.safeParse({
        solicitacaoId: uuid,
        contexto: 'ABERTURA',
        nomeOriginal: 'script.exe',
        mimeType: 'application/x-msdownload',
        tamanhoBytes: 1024,
      }).success,
    ).toBe(false);
  });

  it('valida contratos da Fase 4 (Conclusão Técnica e Materiais)', () => {
    expect(
      ConcluirSolicitacaoSchema.safeParse({
        diagnosticoTecnico: 'Vedante da torneira ressecado',
        solucaoAplicada: 'Substituição do reparo cerâmico 1/4 volta',
        materiais: [
          {
            descricaoMaterial: 'Reparo cerâmico 1/4 volta',
            quantidade: 1,
            unidadeMedida: 'UN',
          },
        ],
      }).success,
    ).toBe(true);

    // Sem diagnóstico/solução deve falhar
    expect(
      ConcluirSolicitacaoSchema.safeParse({
        diagnosticoTecnico: 'ok',
        solucaoAplicada: '',
      }).success,
    ).toBe(false);

    // Quantidade <= 0 deve falhar
    expect(
      ConcluirSolicitacaoSchema.safeParse({
        diagnosticoTecnico: 'Curto no disjuntor',
        solucaoAplicada: 'Troca do disjuntor 20A',
        materiais: [
          {
            descricaoMaterial: 'Disjuntor 20A',
            quantidade: 0,
            unidadeMedida: 'UN',
          },
        ],
      }).success,
    ).toBe(false);
  });

  it('valida contrato de comentários da Fase 5', () => {
    expect(
      ComentarioCreateSchema.safeParse({
        mensagem: 'Peça encomendada ao fornecedor.',
        interno: true,
      }).success,
    ).toBe(true);

    expect(
      ComentarioCreateSchema.safeParse({
        mensagem: '   ',
        interno: false,
      }).success,
    ).toBe(false);
  });
});
