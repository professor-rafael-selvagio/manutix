import {
  computeDashboardIndicadores,
  generateSolicitacoesCsv,
  REQUEST_STATUSES,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertUnitRole,
  authenticateRequest,
  getActiveUnitIds,
} from '../auth/guards.js';
import type { Fase1Repository } from '../repositories/fase1-repository.js';
import type { Fase6Repository } from '../repositories/fase6-repository.js';

export interface RelatoriosRoutesOptions {
  fase1Repository: Fase1Repository;
  fase6Repository: Fase6Repository;
}

const dashboardQuerySchema = z.object({
  unidadeId: z.string().uuid().optional(),
  dataInicio: z.string().optional(),
  dataFim: z.string().optional(),
});

const exportQuerySchema = z.object({
  unidadeId: z.string().uuid().optional(),
  dataInicio: z.string().optional(),
  dataFim: z.string().optional(),
  status: z.enum(REQUEST_STATUSES).optional(),
  categoriaId: z.string().uuid().optional(),
  setorId: z.string().uuid().optional(),
});

function resolveGestorUnidadeId(
  requestedUnidadeId: string | undefined,
  user: Awaited<ReturnType<typeof authenticateRequest>>['user'],
): string {
  if (requestedUnidadeId) return requestedUnidadeId;
  const gestorUnits = getActiveUnitIds(user, ['GESTOR']);
  if (gestorUnits[0]) return gestorUnits[0];
  const anyUnits = getActiveUnitIds(user);
  if (anyUnits[0]) return anyUnits[0];
  throw new ApiError(403, 'Nenhuma unidade ativa associada ao usuário.');
}

export const relatoriosRoutes: FastifyPluginAsync<
  RelatoriosRoutesOptions
> = async (app, opts) => {
  app.get('/api/v1/relatorios/dashboard', async (request) => {
    const { token, user } = await authenticateRequest(
      request,
      opts.fase1Repository,
    );
    const query = dashboardQuerySchema.parse(request.query);
    const unidadeId = resolveGestorUnidadeId(query.unidadeId, user);

    assertUnitRole(user, unidadeId, ['GESTOR']);

    const items = await opts.fase6Repository.listMetricSolicitacoes(token, {
      unidadeId,
      dataInicio: query.dataInicio,
      dataFim: query.dataFim,
    });

    return {
      unidadeId,
      indicadores: computeDashboardIndicadores(items),
    };
  });

  app.get('/api/v1/relatorios/exportar.csv', async (request, reply) => {
    const { token, user } = await authenticateRequest(
      request,
      opts.fase1Repository,
    );
    const query = exportQuerySchema.parse(request.query);
    const unidadeId = resolveGestorUnidadeId(query.unidadeId, user);

    assertUnitRole(user, unidadeId, ['GESTOR']);

    const items = await opts.fase6Repository.listMetricSolicitacoes(token, {
      unidadeId,
      dataInicio: query.dataInicio,
      dataFim: query.dataFim,
      status: query.status,
      categoriaId: query.categoriaId,
      setorId: query.setorId,
    });

    const csv = generateSolicitacoesCsv(items);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header(
        'Content-Disposition',
        'attachment; filename="manutix-solicitacoes.csv"',
      )
      .send(csv);
  });
};
