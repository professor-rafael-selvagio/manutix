export const REQUEST_STATUSES = [
  'ABERTA',
  'EM_ANALISE',
  'AGUARDANDO_ATENDIMENTO',
  'EM_EXECUCAO',
  'AGUARDANDO_MATERIAL',
  'CONCLUIDA',
  'CANCELADA',
  'REABERTA',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type StatusTone =
  | 'info'
  | 'indigo'
  | 'amber'
  | 'orange'
  | 'success'
  | 'neutral'
  | 'danger';

export const REQUEST_STATUS_META: Record<
  RequestStatus,
  { label: string; tone: StatusTone }
> = {
  ABERTA: { label: 'Aberta', tone: 'info' },
  EM_ANALISE: { label: 'Em análise', tone: 'indigo' },
  AGUARDANDO_ATENDIMENTO: { label: 'Aguardando atendimento', tone: 'indigo' },
  EM_EXECUCAO: { label: 'Em execução', tone: 'amber' },
  AGUARDANDO_MATERIAL: { label: 'Aguardando material', tone: 'orange' },
  CONCLUIDA: { label: 'Concluída', tone: 'success' },
  CANCELADA: { label: 'Cancelada', tone: 'neutral' },
  REABERTA: { label: 'Reaberta', tone: 'danger' },
};

export const USER_ROLES = ['SOLICITANTE', 'MANUTENCAO', 'GESTOR'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  SOLICITANTE: 'Solicitante',
  MANUTENCAO: 'Equipe de Manutenção',
  GESTOR: 'Gestor de Manutenção',
};

export const PRIORITY_CODES = ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE'] as const;

export type PriorityCode = (typeof PRIORITY_CODES)[number];

export const PRIORITY_META: Record<
  PriorityCode,
  { label: string; weight: number }
> = {
  BAIXA: { label: 'Baixa', weight: 1 },
  MEDIA: { label: 'Média', weight: 2 },
  ALTA: { label: 'Alta', weight: 3 },
  URGENTE: { label: 'Urgente', weight: 4 },
};

export const MEDIA_LIMITS = {
  MAX_IMAGES_PER_STAGE: 5,
  TARGET_COMPRESSED_IMAGE_BYTES: 500 * 1024,
  MAX_IMAGE_DIMENSION_PX: 1920,
  MAX_VIDEOS_PER_STAGE: 1,
  MAX_VIDEO_DURATION_SECONDS: 30,
  MAX_VIDEO_SIZE_BYTES_CLIENT: 48 * 1024 * 1024,
  MAX_VIDEO_SIZE_BYTES_STORAGE: 50 * 1024 * 1024,
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp'] as const,
  ALLOWED_VIDEO_MIMES: [
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ] as const,
} as const;

export const MATERIAL_UNITS = [
  'UN',
  'M',
  'M2',
  'KG',
  'L',
  'CX',
  'PAR',
] as const;

export type MaterialUnit = (typeof MATERIAL_UNITS)[number];
