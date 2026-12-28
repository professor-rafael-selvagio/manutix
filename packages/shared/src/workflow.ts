import { REQUEST_STATUS_META, type RequestStatus, type UserRole } from './constants.js';

export type TransitionActor = UserRole | 'OWNER_SOLICITANTE';

export interface TransitionRule {
  to: RequestStatus;
  actors: TransitionActor[];
  requiresJustification: boolean;
}

export const ALLOWED_TRANSITIONS: Record<RequestStatus, TransitionRule[]> = {
  ABERTA: [
    { to: 'EM_ANALISE', actors: ['GESTOR'], requiresJustification: false },
    {
      to: 'AGUARDANDO_ATENDIMENTO',
      actors: ['GESTOR'],
      requiresJustification: false,
    },
    {
      to: 'EM_EXECUCAO',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: false,
    },
    {
      to: 'CANCELADA',
      actors: ['GESTOR', 'OWNER_SOLICITANTE'],
      requiresJustification: true,
    },
  ],
  EM_ANALISE: [
    {
      to: 'AGUARDANDO_ATENDIMENTO',
      actors: ['GESTOR'],
      requiresJustification: false,
    },
    { to: 'CANCELADA', actors: ['GESTOR'], requiresJustification: true },
  ],
  AGUARDANDO_ATENDIMENTO: [
    {
      to: 'EM_EXECUCAO',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: false,
    },
    { to: 'CANCELADA', actors: ['GESTOR'], requiresJustification: true },
  ],
  EM_EXECUCAO: [
    {
      to: 'AGUARDANDO_MATERIAL',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: true,
    },
    {
      to: 'CONCLUIDA',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: false,
    },
    { to: 'CANCELADA', actors: ['GESTOR'], requiresJustification: true },
  ],
  AGUARDANDO_MATERIAL: [
    {
      to: 'EM_EXECUCAO',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: false,
    },
    { to: 'CANCELADA', actors: ['GESTOR'], requiresJustification: true },
  ],
  CONCLUIDA: [
    {
      to: 'REABERTA',
      actors: ['GESTOR', 'OWNER_SOLICITANTE'],
      requiresJustification: true,
    },
  ],
  CANCELADA: [
    { to: 'REABERTA', actors: ['GESTOR'], requiresJustification: true },
  ],
  REABERTA: [
    {
      to: 'AGUARDANDO_ATENDIMENTO',
      actors: ['GESTOR'],
      requiresJustification: false,
    },
    {
      to: 'EM_EXECUCAO',
      actors: ['GESTOR', 'MANUTENCAO'],
      requiresJustification: false,
    },
  ],
};

function canActorTrigger(
  actors: TransitionActor[],
  roles: UserRole[],
  isOwner: boolean,
): boolean {
  for (const actor of actors) {
    if (actor === 'OWNER_SOLICITANTE' && isOwner) {
      return true;
    }
    if (actor !== 'OWNER_SOLICITANTE' && roles.includes(actor)) {
      return true;
    }
  }
  return false;
}

export function getAllowedNextStatuses(params: {
  from: RequestStatus;
  roles: UserRole[];
  isOwner: boolean;
}): Array<{
  status: RequestStatus;
  label: string;
  requiresJustification: boolean;
}> {
  const rules = ALLOWED_TRANSITIONS[params.from] ?? [];
  return rules
    .filter((rule) => canActorTrigger(rule.actors, params.roles, params.isOwner))
    .map((rule) => ({
      status: rule.to,
      label: REQUEST_STATUS_META[rule.to].label,
      requiresJustification: rule.requiresJustification,
    }));
}

export function validateStatusTransition(params: {
  from: RequestStatus;
  to: RequestStatus;
  roles: UserRole[];
  isOwner: boolean;
  justificativa?: string | null;
}): { ok: true } | { ok: false; error: string } {
  if (params.from === params.to) {
    return {
      ok: false,
      error: 'A solicitação já se encontra neste status.',
    };
  }

  const rule = (ALLOWED_TRANSITIONS[params.from] ?? []).find(
    (item) => item.to === params.to,
  );
  if (!rule) {
    return {
      ok: false,
      error: `Transição de ${REQUEST_STATUS_META[params.from].label} para ${REQUEST_STATUS_META[params.to].label} não é permitida.`,
    };
  }

  if (!canActorTrigger(rule.actors, params.roles, params.isOwner)) {
    return {
      ok: false,
      error: 'Seu perfil não possui permissão para executar esta transição.',
    };
  }

  if (
    rule.requiresJustification &&
    (!params.justificativa || params.justificativa.trim().length < 3)
  ) {
    return {
      ok: false,
      error: `Informe uma justificativa (mínimo 3 caracteres) para alterar para ${REQUEST_STATUS_META[params.to].label}.`,
    };
  }

  return { ok: true };
}

export function isSolicitacaoAtrasada(params: {
  status: RequestStatus;
  abertoEm: string;
  slaHoras?: number | null;
  now?: Date;
}): boolean {
  if (params.status === 'CONCLUIDA' || params.status === 'CANCELADA') {
    return false;
  }
  if (!params.slaHoras || params.slaHoras <= 0) {
    return false;
  }
  const openedMs = new Date(params.abertoEm).getTime();
  if (Number.isNaN(openedMs)) return false;
  const nowMs = (params.now ?? new Date()).getTime();
  return nowMs - openedMs > params.slaHoras * 3600 * 1000;
}
