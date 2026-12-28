import {
  UsuarioAdminUpdateSchema,
  UsuarioVinculoCreateSchema,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertUnitRole,
  authenticateRequest,
  getActiveUnitIds,
} from '../auth/guards.js';
import type { Fase1RouteOptions } from './public-onboarding.js';

const UsuariosListQuerySchema = z.object({
  unidadeId: z.string().uuid(),
  q: z.string().optional(),
});
const IdParamSchema = z.object({ id: z.string().uuid() });
const VinculoParamsSchema = z.object({
  id: z.string().uuid(),
  vinculoId: z.string().uuid(),
});

export const usuariosRoutes: FastifyPluginAsync<Fase1RouteOptions> = async (
  app,
  { repository },
) => {
  app.get('/api/v1/usuarios', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const query = UsuariosListQuerySchema.parse(request.query);
    assertUnitRole(user, query.unidadeId, ['GESTOR']);
    const usuarios = await repository.listUsuarios(
      token,
      query.unidadeId,
      query.q,
    );
    return { usuarios };
  });

  app.patch('/api/v1/usuarios/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    const target = await repository.getUsuarioById(token, id);
    if (!target) {
      throw new ApiError(404, 'Usuário não encontrado.');
    }

    const gestorUnits = new Set(getActiveUnitIds(user, ['GESTOR']));
    const sharesUnit = target.vinculos.some((v) =>
      gestorUnits.has(v.unidadeId),
    );
    if (!sharesUnit) {
      throw new ApiError(
        403,
        'Você não possui permissão de Gestor em nenhuma unidade deste usuário.',
      );
    }

    const body = UsuarioAdminUpdateSchema.parse(request.body);
    if (id === user.id && body.ativo === false) {
      throw new ApiError(
        422,
        'Não é permitido desativar a própria conta administrativa.',
      );
    }

    const updated = await repository.updateUsuario(token, id, body);
    return { usuario: updated };
  });

  app.post('/api/v1/usuarios/:id/vinculos', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = UsuarioVinculoCreateSchema.parse(request.body);
    assertUnitRole(user, body.unidadeId, ['GESTOR']);

    const target = await repository.getUsuarioById(token, id);
    if (!target) {
      throw new ApiError(404, 'Usuário não encontrado.');
    }

    const vinculo = await repository.addUsuarioVinculo(token, id, body);
    return reply.code(201).send({ vinculo });
  });

  app.delete('/api/v1/usuarios/:id/vinculos/:vinculoId', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id, vinculoId } = VinculoParamsSchema.parse(request.params);
    const target = await repository.getUsuarioById(token, id);
    if (!target) {
      throw new ApiError(404, 'Usuário não encontrado.');
    }

    const vinculo = target.vinculos.find((v) => v.id === vinculoId);
    if (!vinculo) {
      throw new ApiError(404, 'Vínculo não encontrado.');
    }

    assertUnitRole(user, vinculo.unidadeId, ['GESTOR']);

    if (id === user.id && vinculo.perfil === 'GESTOR') {
      const otherGestorRoles = user.vinculos.filter(
        (v) => v.ativo && v.perfil === 'GESTOR' && v.id !== vinculoId,
      );
      if (otherGestorRoles.length === 0) {
        throw new ApiError(
          422,
          'Não é permitido remover o seu próprio último acesso de Gestor.',
        );
      }
    }

    await repository.removeUsuarioVinculo(token, id, vinculoId);
    return { ok: true };
  });
};
