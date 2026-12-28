import { z } from 'zod';
import {
  MATERIAL_UNITS,
  PRIORITY_CODES,
  REQUEST_STATUSES,
  USER_ROLES,
} from './constants.js';

export const SnSchema = z
  .string()
  .regex(
    /^\d{7}$/,
    'O número funcional (SN) deve conter exatamente 7 dígitos numéricos.',
  );

export const RequestStatusSchema = z.enum(REQUEST_STATUSES);
export const UserRoleSchema = z.enum(USER_ROLES);
export const PriorityCodeSchema = z.enum(PRIORITY_CODES);

export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.literal('manutix-api'),
  version: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  supabase: z.enum(['connected', 'unconfigured', 'error']),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// ============================================================================
// Fase 1 — Autenticação, Auto-Cadastro (SN), RBAC e Cadastros Estruturais
// ============================================================================

export const LoginInputSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

export const AutoRegisterInputSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, 'Informe seu nome completo (mínimo 3 caracteres).')
    .max(150),
  email: z.string().trim().email('Informe um e-mail corporativo válido.'),
  sn: SnSchema,
  unidadeId: z.string().uuid('Selecione uma unidade válida.'),
  password: z
    .string()
    .min(8, 'A senha deve ter no mínimo 8 caracteres.')
    .max(128),
});

export const ValidateAutoRegisterSchema = z.object({
  sn: SnSchema,
  email: z.string().trim().email('Informe um e-mail corporativo válido.'),
  unidadeId: z.string().uuid('Selecione uma unidade válida.'),
});

export const ForgotPasswordInputSchema = z.object({
  email: z.string().trim().email('Informe um e-mail corporativo válido.'),
});

export const ResetPasswordInputSchema = z.object({
  password: z
    .string()
    .min(8, 'A nova senha deve ter no mínimo 8 caracteres.')
    .max(128),
});

export const UpdateProfileSchema = z.object({
  nome: z.string().trim().min(3, 'Mínimo 3 caracteres.').max(150),
  telefone: z.string().trim().max(30).nullable().optional(),
  cargo: z.string().trim().max(100).nullable().optional(),
});

export const UnidadeCreateSchema = z.object({
  codigo: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .transform((v) => v.toUpperCase()),
  nome: z.string().trim().min(2).max(150),
  cnpjIdentificador: z.string().trim().max(20).nullable().optional(),
  endereco: z.string().trim().max(300).nullable().optional(),
  cidade: z.string().trim().max(100).nullable().optional(),
  uf: z
    .string()
    .trim()
    .length(2)
    .transform((v) => v.toUpperCase())
    .nullable()
    .optional(),
  dominiosEmailPermitidos: z.array(z.string().trim().toLowerCase()).default([]),
  configuracoesJson: z
    .object({
      permitir_auto_atribuicao: z.boolean().default(true),
      exigir_foto_conclusao: z.boolean().default(false),
    })
    .optional(),
});

export const UnidadeUpdateSchema = UnidadeCreateSchema.partial().extend({
  ativo: z.boolean().optional(),
});

export const SetorCreateSchema = z.object({
  unidadeId: z.string().uuid(),
  nome: z.string().trim().min(2).max(120),
  sigla: z.string().trim().max(20).nullable().optional(),
  descricao: z.string().trim().max(500).nullable().optional(),
});

export const SetorUpdateSchema = z.object({
  nome: z.string().trim().min(2).max(120).optional(),
  sigla: z.string().trim().max(20).nullable().optional(),
  descricao: z.string().trim().max(500).nullable().optional(),
  ativo: z.boolean().optional(),
});

export const LocalCreateSchema = z.object({
  unidadeId: z.string().uuid(),
  setorId: z.string().uuid(),
  nome: z.string().trim().min(2).max(150),
  blocoPredio: z.string().trim().max(80).nullable().optional(),
  andar: z.string().trim().max(40).nullable().optional(),
  pontoReference: z.string().trim().max(200).nullable().optional(),
  pontoReferencia: z.string().trim().max(200).nullable().optional(),
});

export const LocalUpdateSchema = z.object({
  setorId: z.string().uuid().optional(),
  nome: z.string().trim().min(2).max(150).optional(),
  blocoPredio: z.string().trim().max(80).nullable().optional(),
  andar: z.string().trim().max(40).nullable().optional(),
  pontoReferencia: z.string().trim().max(200).nullable().optional(),
  ativo: z.boolean().optional(),
});

export const CategoriaCreateSchema = z.object({
  unidadeId: z.string().uuid().nullable().optional(),
  nome: z.string().trim().min(2).max(100),
  descricao: z.string().trim().max(500).nullable().optional(),
  icone: z.string().trim().max(50).nullable().optional(),
  corHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default('#2563EB'),
  slaAtendimentoHoras: z.number().int().positive().nullable().optional(),
  slaResolucaoHoras: z.number().int().positive().nullable().optional(),
});

export const CategoriaUpdateSchema = CategoriaCreateSchema.partial().extend({
  ativo: z.boolean().optional(),
});

export const PrioridadeUpdateSchema = z.object({
  nome: z.string().trim().min(2).max(60).optional(),
  corHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  slaReferenciaHoras: z.number().int().positive().optional(),
  padraoAbertura: z.boolean().optional(),
  ativo: z.boolean().optional(),
});

export const UsuarioAdminUpdateSchema = z.object({
  nome: z.string().trim().min(3).max(150).optional(),
  sn: SnSchema.optional(),
  telefone: z.string().trim().max(30).nullable().optional(),
  cargo: z.string().trim().max(100).nullable().optional(),
  ativo: z.boolean().optional(),
});

export const UsuarioVinculoCreateSchema = z.object({
  unidadeId: z.string().uuid(),
  perfil: UserRoleSchema,
});

// ============================================================================
// DTOs de Resposta
// ============================================================================

export interface UserUnitRoleDto {
  id: string;
  unidadeId: string;
  unidadeCodigo: string;
  unidadeNome: string;
  perfil: z.infer<typeof UserRoleSchema>;
  ativo: boolean;
}

export interface UserSessionProfile {
  id: string;
  sn: string;
  nome: string;
  email: string;
  telefone: string | null;
  cargo: string | null;
  ativo: boolean;
  vinculos: UserUnitRoleDto[];
}

export interface PublicUnidadeDto {
  id: string;
  codigo: string;
  nome: string;
  dominiosEmailPermitidos: string[];
}

export interface UnidadeDto {
  id: string;
  codigo: string;
  nome: string;
  cnpjIdentificador: string | null;
  endereco: string | null;
  cidade: string | null;
  uf: string | null;
  dominiosEmailPermitidos: string[];
  configuracoesJson: {
    permitir_auto_atribuicao: boolean;
    exigir_foto_conclusao: boolean;
  };
  ativo: boolean;
}

export interface SetorDto {
  id: string;
  unidadeId: string;
  nome: string;
  sigla: string | null;
  descricao: string | null;
  ativo: boolean;
}

export interface LocalDto {
  id: string;
  unidadeId: string;
  setorId: string;
  nome: string;
  blocoPredio: string | null;
  andar: string | null;
  pontoReferencia: string | null;
  codigoEtiquetaQr: string | null;
  ativo: boolean;
}

export interface CategoriaDto {
  id: string;
  unidadeId: string | null;
  nome: string;
  descricao: string | null;
  icone: string | null;
  corHex: string;
  slaAtendimentoHoras: number | null;
  slaResolucaoHoras: number | null;
  ativo: boolean;
}

export interface PrioridadeDto {
  id: string;
  codigo: z.infer<typeof PriorityCodeSchema>;
  nome: string;
  nivelPeso: number;
  corHex: string;
  slaReferenciaHoras: number;
  padraoAbertura: boolean;
  ativo: boolean;
}

export interface UsuarioAdminDto {
  id: string;
  sn: string;
  nome: string;
  email: string;
  telefone: string | null;
  cargo: string | null;
  ativo: boolean;
  vinculos: UserUnitRoleDto[];
}

// ============================================================================
// Fase 2 — Solicitações, Histórico Imutável e Motor de Mídia
// ============================================================================

export const AnexoContextoSchema = z.enum([
  'ABERTURA',
  'DIAGNOSTICO',
  'EXECUCAO_EVIDENCIA',
  'COMENTARIO',
]);
export type AnexoContexto = z.infer<typeof AnexoContextoSchema>;

export const TipoArquivoSchema = z.enum(['IMAGEM', 'VIDEO', 'DOCUMENTO']);
export type TipoArquivo = z.infer<typeof TipoArquivoSchema>;

export const SolicitacaoCreateSchema = z.object({
  unidadeId: z.string().uuid('Selecione uma unidade válida.'),
  setorId: z.string().uuid('Selecione um setor válido.'),
  localId: z.string().uuid('Selecione um local válido.'),
  categoriaId: z.string().uuid().nullable().optional(),
  titulo: z
    .string()
    .trim()
    .min(4, 'Informe um título resumido (mínimo 4 caracteres).')
    .max(160, 'O título deve ter no máximo 160 caracteres.'),
  descricao: z
    .string()
    .trim()
    .min(10, 'Descreva o problema com mais detalhes (mínimo 10 caracteres).')
    .max(2000, 'A descrição deve ter no máximo 2000 caracteres.'),
  complementoLocal: z.string().trim().max(200).nullable().optional(),
});

const ALLOWED_IMAGE_MIME_SET = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_VIDEO_MIME_SET = new Set<string>([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE_BYTES_CLIENT = 48 * 1024 * 1024;
const MAX_VIDEO_DURATION_SECONDS = 30;

export const MediaPresignRequestSchema = z
  .object({
    solicitacaoId: z.string().uuid(),
    contexto: AnexoContextoSchema.default('ABERTURA'),
    nomeOriginal: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1).max(100),
    tamanhoBytes: z.number().int().positive(),
    duracaoSegundos: z.number().int().nonnegative().nullable().optional(),
  })
  .superRefine((val, ctx) => {
    const isImage = ALLOWED_IMAGE_MIME_SET.has(val.mimeType);
    const isVideo = ALLOWED_VIDEO_MIME_SET.has(val.mimeType);

    if (!isImage && !isVideo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mimeType'],
        message:
          'Tipo de arquivo não suportado. Use JPG, PNG, WebP, MP4, WebM ou MOV.',
      });
      return;
    }

    if (isImage && val.tamanhoBytes > MAX_IMAGE_SIZE_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tamanhoBytes'],
        message: 'A imagem excede o limite máximo de 5 MB após compressão.',
      });
    }

    if (isVideo) {
      if (val.tamanhoBytes > MAX_VIDEO_SIZE_BYTES_CLIENT) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tamanhoBytes'],
          message: 'O vídeo excede o limite máximo de 48 MB.',
        });
      }
      if (
        val.duracaoSegundos !== undefined &&
        val.duracaoSegundos !== null &&
        val.duracaoSegundos > MAX_VIDEO_DURATION_SECONDS
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['duracaoSegundos'],
          message: 'O vídeo deve ter no máximo 30 segundos de duração.',
        });
      }
    }
  });

export const AnexoRegisterSchema = z.object({
  solicitacaoId: z.string().uuid(),
  contexto: AnexoContextoSchema.default('ABERTURA'),
  tipoArquivo: TipoArquivoSchema,
  chaveStorage: z.string().trim().min(1),
  nomeOriginal: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(100),
  tamanhoBytes: z.number().int().positive().max(52428800),
  larguraPx: z.number().int().positive().nullable().optional(),
  alturaPx: z.number().int().positive().nullable().optional(),
  duracaoSegundos: z.number().int().nonnegative().max(30).nullable().optional(),
});

export interface AnexoDto {
  id: string;
  solicitacaoId: string;
  enviadoPorId: string;
  contexto: AnexoContexto;
  tipoArquivo: TipoArquivo;
  chaveStorage: string;
  nomeOriginal: string;
  mimeType: string;
  tamanhoBytes: number;
  larguraPx: number | null;
  alturaPx: number | null;
  duracaoSegundos: number | null;
  signedUrl: string | null;
  criadoEm: string;
}

export interface HistoricoStatusDto {
  id: string;
  solicitacaoId: string;
  statusAnterior: z.infer<typeof RequestStatusSchema> | null;
  statusNovo: z.infer<typeof RequestStatusSchema>;
  alteradoPorId: string;
  alteradoPorNome?: string;
  observacaoJustificativa: string | null;
  criadoEm: string;
}

export interface SolicitacaoResumoDto {
  id: string;
  protocolo: string;
  unidadeId: string;
  setorId: string;
  setorNome?: string;
  localId: string;
  localNome?: string;
  categoriaId: string | null;
  categoriaNome?: string | null;
  prioridadeId: string | null;
  prioridadeCodigo?: z.infer<typeof PriorityCodeSchema> | null;
  titulo: string;
  status: z.infer<typeof RequestStatusSchema>;
  abertoEm: string;
  concluidoEm: string | null;
}

export interface SolicitacaoDetalheDto extends SolicitacaoResumoDto {
  solicitanteId: string;
  solicitanteNome?: string;
  solicitanteSn?: string;
  responsavelAtualId: string | null;
  descricao: string;
  complementoLocal: string | null;
  triadoEm: string | null;
  execucaoIniciadaEm: string | null;
  canceladoEm: string | null;
  motivoCancelamento: string | null;
  reabertaContagem: number;
  anexos: AnexoDto[];
  historico: HistoricoStatusDto[];
}

export interface LocalAbertasAlertDto {
  totalAbertas: number;
  categorias: string[];
}

// ============================================================================
// Fase 3 — Máquina de Estados, Triagem e Distribuição
// ============================================================================

export const SolicitacaoTriagemSchema = z.object({
  categoriaId: z.string().uuid().nullable().optional(),
  prioridadeId: z.string().uuid().nullable().optional(),
  responsavelId: z.string().uuid().nullable().optional(),
  statusNovo: RequestStatusSchema.optional(),
  justificativa: z.string().trim().max(1000).nullable().optional(),
  statusEsperado: RequestStatusSchema.optional(),
});

export const SolicitacaoTransicaoSchema = z.object({
  statusNovo: RequestStatusSchema,
  justificativa: z.string().trim().max(1000).nullable().optional(),
  statusEsperado: RequestStatusSchema.optional(),
});

export interface SolicitacaoResponsavelDto {
  id: string;
  solicitacaoId: string;
  tecnicoId: string;
  tecnicoNome?: string;
  tecnicoSn?: string;
  atribuidoPorId: string;
  papel: 'RESPONSAVEL_PRINCIPAL' | 'APOIO';
  ativo: boolean;
  atribuidoEm: string;
  encerradoEm: string | null;
  motivoTroca: string | null;
}

export interface TecnicoUnidadeDto {
  id: string;
  sn: string;
  nome: string;
  email: string;
  perfil: z.infer<typeof UserRoleSchema>;
}

export interface SolicitacaoGestaoItemDto extends SolicitacaoResumoDto {
  solicitanteId: string;
  solicitanteNome?: string;
  solicitanteSn?: string;
  responsavelAtualId: string | null;
  responsavelAtualNome?: string | null;
  slaReferenciaHoras: number | null;
  atrasada: boolean;
  reabertaContagem: number;
}

// ============================================================================
// Fase 4 — Execução Técnica, Materiais e Conclusão
// ============================================================================

export const MaterialUnitSchema = z.enum(MATERIAL_UNITS);

export const MaterialItemInputSchema = z.object({
  descricaoMaterial: z
    .string()
    .trim()
    .min(2, 'Informe a descrição do material.')
    .max(160),
  quantidade: z.coerce
    .number()
    .positive('A quantidade deve ser maior que zero.'),
  unidadeMedida: MaterialUnitSchema.default('UN'),
  codigoInterno: z.string().trim().max(60).nullable().optional(),
  observacao: z.string().trim().max(300).nullable().optional(),
});

export const ConcluirSolicitacaoSchema = z.object({
  diagnosticoTecnico: z
    .string()
    .trim()
    .min(5, 'Informe o diagnóstico técnico (mínimo 5 caracteres).')
    .max(3000),
  solucaoAplicada: z
    .string()
    .trim()
    .min(5, 'Informe a solução aplicada (mínimo 5 caracteres).')
    .max(3000),
  causaIdentificada: z.string().trim().max(120).nullable().optional(),
  tempoEfetivoMinutos: z.coerce.number().int().nonnegative().nullable().optional(),
  observacoesFinais: z.string().trim().max(1000).nullable().optional(),
  materiais: z.array(MaterialItemInputSchema).default([]),
  statusEsperado: RequestStatusSchema.optional(),
});

export const AssumirSolicitacaoSchema = z.object({
  iniciarExecucao: z.boolean().default(false),
});

export interface MaterialUtilizadoDto {
  id: string;
  servicoExecutadoId: string;
  solicitacaoId: string;
  descricaoMaterial: string;
  quantidade: number;
  unidadeMedida: z.infer<typeof MaterialUnitSchema>;
  codigoInterno: string | null;
  observacao: string | null;
  criadoEm: string;
}

export interface ServicoExecutadoDto {
  id: string;
  solicitacaoId: string;
  tecnicoId: string;
  tecnicoNome?: string;
  tecnicoSn?: string;
  diagnosticoTecnico: string;
  solucaoAplicada: string;
  causaIdentificada: string | null;
  iniciadoEm: string;
  finalizadoEm: string | null;
  tempoEfetivoMinutos: number | null;
  observacoesFinais: string | null;
  materiais: MaterialUtilizadoDto[];
  criadoEm: string;
}

export interface MaterialSugestaoDto {
  descricaoMaterial: string;
  unidadeMedida: z.infer<typeof MaterialUnitSchema>;
  usos: number;
}

// ============================================================================
// Fase 5 — Comentários (Público / Interno) e Notificações
// ============================================================================

export const ComentarioCreateSchema = z.object({
  mensagem: z
    .string()
    .trim()
    .min(1, 'Escreva uma mensagem antes de enviar.')
    .max(2000, 'O comentário deve ter no máximo 2000 caracteres.'),
  interno: z.boolean().default(false),
});

export interface ComentarioDto {
  id: string;
  solicitacaoId: string;
  autorId: string;
  autorNome?: string;
  autorSn?: string;
  mensagem: string;
  interno: boolean;
  criadoEm: string;
}

export interface NotificacaoDto {
  id: string;
  usuarioId: string;
  solicitacaoId: string | null;
  tipoEvento: string;
  titulo: string;
  resumo: string;
  canal: 'IN_APP' | 'EMAIL' | 'PUSH';
  lida: boolean;
  lidaEm: string | null;
  criadoEm: string;
}
