import {
  LocalCreateSchema,
  LocalUpdateSchema,
  SetorCreateSchema,
  SetorUpdateSchema,
  UnidadeCreateSchema,
  UnidadeUpdateSchema,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertAnyGestor,
  assertUnitRole,
  authenticateRequest,
  getActiveUnitIds,
} from '../auth/guards.js';
import type { Fase1RouteOptions } from './public-onboarding.js';

const IdParamSchema = z.object({ id: z.string().uuid() });
const UnidadeFilterQuerySchema = z.object({
  unidadeId: z.string().uuid().optional(),
});
const LocalFilterQuerySchema = z.object({
  unidadeId: z.string().uuid().optional(),
  setorId: z.string().uuid().optional(),
});

export const estruturaRoutes: FastifyPluginAsync<Fase1RouteOptions> = async (
  app,
  { repository },
) => {
  // ---- Unidades ----
  app.get('/api/v1/unidades', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const all = await repository.listUnidades(token);
    const isAnyGestor = user.vinculos.some(
      (v) => v.ativo && v.perfil === 'GESTOR',
    );
    if (isAnyGestor) {
      return { unidades: all };
    }
    const allowedUnits = new Set(getActiveUnitIds(user));
    return {
      unidades: all.filter((u) => allowedUnits.has(u.id)),
    };
  });

  app.post('/api/v1/unidades', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, repository);
    assertAnyGestor(user);
    const body = UnidadeCreateSchema.parse(request.body);
    const created = await repository.createUnidade(token, body);
    return reply.code(201).send({ unidade: created });
  });

  app.patch('/api/v1/unidades/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    assertAnyGestor(user);
    const body = UnidadeUpdateSchema.parse(request.body);
    const updated = await repository.updateUnidade(token, id, body);
    if (!updated) {
      throw new ApiError(404, 'Unidade não encontrada.');
    }
    return { unidade: updated };
  });

  // ---- Setores ----
  app.get('/api/v1/setores', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const query = UnidadeFilterQuerySchema.parse(request.query);
    if (query.unidadeId) {
      assertUnitRole(user, query.unidadeId, [
        'SOLICITANTE',
        'MANUTENCAO',
        'GESTOR',
      ]);
      const setores = await repository.listSetores(token, query.unidadeId);
      return { setores };
    }
    const allowedUnits = new Set(getActiveUnitIds(user));
    const all = await repository.listSetores(token);
    return {
      setores: all.filter((s) => allowedUnits.has(s.unidadeId)),
    };
  });

  app.post('/api/v1/setores', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, repository);
    const body = SetorCreateSchema.parse(request.body);
    assertUnitRole(user, body.unidadeId, ['GESTOR']);
    const created = await repository.createSetor(token, body);
    return reply.code(201).send({ setor: created });
  });

  app.patch('/api/v1/setores/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    const existing = await repository.getSetorById(token, id);
    if (!existing) {
      throw new ApiError(404, 'Setor não encontrado.');
    }
    assertUnitRole(user, existing.unidadeId, ['GESTOR']);
    const body = SetorUpdateSchema.parse(request.body);
    const updated = await repository.updateSetor(token, id, body);
    return { setor: updated };
  });

  // ---- Locais ----
  app.get('/api/v1/locais', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const query = LocalFilterQuerySchema.parse(request.query);
    if (query.unidadeId) {
      assertUnitRole(user, query.unidadeId, [
        'SOLICITANTE',
        'MANUTENCAO',
        'GESTOR',
      ]);
      const locais = await repository.listLocais(token, query);
      return { locais };
    }
    const allowedUnits = new Set(getActiveUnitIds(user));
    const all = await repository.listLocais(token, { setorId: query.setorId });
    return {
      locais: all.filter((l) => allowedUnits.has(l.unidadeId)),
    };
  });

  app.post('/api/v1/locais', async (request, reply) => {
    const { token, user } = await authenticateRequest(request, repository);
    const body = LocalCreateSchema.parse(request.body);
    assertUnitRole(user, body.unidadeId, ['GESTOR']);

    const setor = await repository.getSetorById(token, body.setorId);
    if (!setor || setor.unidadeId !== body.unidadeId) {
      throw new ApiError(
        422,
        'O setor informado não pertence à unidade selecionada.',
      );
    }

    const created = await repository.createLocal(token, {
      unidadeId: body.unidadeId,
      setorId: body.setorId,
      nome: body.nome,
      blocoPredio: body.blocoPredio ?? null,
      andar: body.andar ?? null,
      pontoReferencia: body.pontoReferencia ?? body.pontoReference ?? null,
    });
    return reply.code(201).send({ local: created });
  });

  app.patch('/api/v1/locais/:id', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const { id } = IdParamSchema.parse(request.params);
    const existing = await repository.getLocalById(token, id);
    if (!existing) {
      throw new ApiError(404, 'Local não encontrado.');
    }
    assertUnitRole(user, existing.unidadeId, ['GESTOR']);
    const body = LocalUpdateSchema.parse(request.body);
    if (body.setorId) {
      const setor = await repository.getSetorById(token, body.setorId);
      if (!setor || setor.unidadeId !== existing.unidadeId) {
        throw new ApiError(
          422,
          'O setor informado não pertence à mesma unidade do local.',
        );
      }
    }
    const updated = await repository.updateLocal(token, id, body);
    return { local: updated };
  });
};
