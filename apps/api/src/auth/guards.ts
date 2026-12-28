import type { UserRole, UserSessionProfile } from '@manutix/shared';
import type { FastifyRequest } from 'fastify';
import type { Fase1Repository } from '../repositories/fase1-repository.js';

export class ApiError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface AuthenticatedContext {
  token: string;
  user: UserSessionProfile;
}

export async function authenticateRequest(
  request: FastifyRequest,
  repository: Fase1Repository,
): Promise<AuthenticatedContext> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Token de autenticação ausente ou inválido.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new ApiError(401, 'Token de autenticação vazio.');
  }

  const user = await repository.resolveUserByToken(token);
  if (!user) {
    throw new ApiError(401, 'Sessão expirada ou usuário não encontrado.');
  }

  if (!user.ativo) {
    throw new ApiError(
      403,
      'Sua conta está inativa. Procure o Gestor de Manutenção.',
    );
  }

  return { token, user };
}

export function getActiveUnitIds(
  user: UserSessionProfile,
  roles?: UserRole[],
): string[] {
  return Array.from(
    new Set(
      user.vinculos
        .filter((v) => {
          if (!v.ativo) return false;
          if (!roles) return true;
          return roles.includes(v.perfil);
        })
        .map((v) => v.unidadeId),
    ),
  );
}

export function assertUnitRole(
  user: UserSessionProfile,
  unidadeId: string,
  allowedRoles: UserRole[],
): void {
  const hasRole = user.vinculos.some(
    (v) =>
      v.ativo &&
      v.unidadeId === unidadeId &&
      allowedRoles.includes(v.perfil),
  );

  if (!hasRole) {
    throw new ApiError(
      403,
      'Você não possui permissão para executar esta ação nesta unidade.',
    );
  }
}

export function assertAnyGestor(user: UserSessionProfile): void {
  const isGestor = user.vinculos.some(
    (v) => v.ativo && v.perfil === 'GESTOR',
  );
  if (!isGestor) {
    throw new ApiError(
      403,
      'Acesso restrito a usuários com perfil Gestor de Manutenção.',
    );
  }
}
