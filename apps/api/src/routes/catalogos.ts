import {
  CategoriaCreateSchema,
  CategoriaUpdateSchema,
  PrioridadeUpdateSchema,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertAnyGestor,
  assertUnitRole,
  authenticateRequest,
} from '../auth/guards.js';
import type { Fase1RouteOptions } from './public-onboarding.js';

const IdParamSchema = z.object({ id: z.string().uuid() });
const CategoriaQuerySchema = z.object({
  unidadeId: z.string().uuid().optional(),
});

export const catalogosRoutes: FastifyPluginAsync<Fase1RouteOptions> = async (
  app,
  { repository },
) => {
  app.get('/api/v1/categorias', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const query = CategoriaQuerySchema.parse(request.query);
    if (query.unidadeId) {
      assertUnitRole(user, query.unidadeId, [
        'SOLICITANTE',
        'MANUTENCAO',
        'GESTOR',
      ]);
    }
    const categorias = await repository.listCategorias(token, query.unidadeId);
    return { categorias };
  });

  app.post('/api/v1/categorias', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, repository);
    const body = CategoriaCreateSchema.parse(request.body);
    if (body.unidadeId) {
      assertUnitRole(user, body.unidadeId, ['GESTOR']);
    } else {
      assertAnyGestor(user);
    }
    const created = await repository.createCategoria(token, body);
    return reply.code(201).send({ categoria: created });
  });

  app.patch('/api/v1/categorias/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    const existing = await repository.getCategoriaById(token, id);
    if (!existing) {
      throw new ApiError(404, 'Categoria não encontrada.');
    }
    if (existing.unidadeId) {
      assertUnitRole(user, existing.unidadeId, ['GESTOR']);
    } else {
      assertAnyGestor(user);
    }
    const body = CategoriaUpdateSchema.parse(request.body);
    const updated = await repository.updateCategoria(token, id, body);
    return { categoria: updated };
  });

  app.get('/api/v1/prioridades', async (request) => {
    const { token } = await authenticateRequest(request, repository);
    const prioridades = await repository.listPrioridades(token);
    return { prioridades };
  });

  app.patch('/api/v1/prioridades/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    assertAnyGestor(user);
    const { id } = IdParamSchema.parse(request.params);
    const body = PrioridadeUpdateSchema.parse(request.body);
    const updated = await repository.updatePrioridade(token, id, body);
    if (!updated) {
      throw new ApiError(404, 'Prioridade não encontrada.');
    }
    return { prioridade: updated };
  });
};
