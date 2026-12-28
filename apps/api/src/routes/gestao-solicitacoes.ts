import {
  RequestStatusSchema,
  SolicitacaoTransicaoSchema,
  SolicitacaoTriagemSchema,
} from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  ApiError,
  assertUnitRole,
  authenticateRequest,
} from '../auth/guards.js';
import type { Fase1Repository } from '../repositories/fase1-repository.js';
import type { Fase2Repository } from '../repositories/fase2-repository.js';
import type { Fase3Repository } from '../repositories/fase3-repository.js';

export interface GestaoSolicitacoesRouteOptions {
  fase1Repository: Fase1Repository;
  fase2Repository: Fase2Repository;
  fase3Repository: Fase3Repository;
}

const IdParamSchema = z.object({ id: z.string().uuid() });
const GestaoListQuerySchema = z.object({
  unidadeId: z.string().uuid(),
  status: RequestStatusSchema.optional(),
  prioridadeId: z.string().uuid().optional(),
  categoriaId: z.string().uuid().optional(),
  setorId: z.string().uuid().optional(),
  responsavelId: z.string().uuid().optional(),
  q: z.string().optional(),
  apenasAtrasadas: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  semTriagem: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const gestaoSolicitacoesRoutes: FastifyPluginAsync<
  GestaoSolicitacoesRouteOptions
> = async (app, { fase1Repository, fase2Repository, fase3Repository }) => {
  app.get('/api/v1/solicitacoes', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const query = GestaoListQuerySchema.parse(request.query);
    assertUnitRole(user, query.unidadeId, ['MANUTENCAO', 'GESTOR']);

    const solicitacoes = await fase3Repository.listSolicitacoesGestao(
      token,
      query,
    );
    return { solicitacoes };
  });

  app.get('/api/v1/unidades/:id/tecnicos', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    assertUnitRole(user, id, ['MANUTENCAO', 'GESTOR']);

    const tecnicos = await fase3Repository.listTecnicosUnidade(token, id);
    return { tecnicos };
  });

  app.get('/api/v1/solicitacoes/:id/responsaveis', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    const isOwner = sol.solicitanteId === user.id;
    const isStaff = user.vinculos.some(
      (v) =>
        v.ativo &&
        v.unidadeId === sol.unidadeId &&
        (v.perfil === 'MANUTENCAO' || v.perfil === 'GESTOR'),
    );
    if (!isOwner && !isStaff) {
      throw new ApiError(403, 'Sem permissão para consultar responsáveis.');
    }

    const responsaveis = await fase3Repository.listResponsaveisSolicitacao(
      token,
      id,
    );
    return { responsaveis };
  });

  app.patch('/api/v1/solicitacoes/:id/triagem', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = SolicitacaoTriagemSchema.parse(request.body);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    assertUnitRole(user, sol.unidadeId, ['GESTOR']);
    const actorRoles = user.vinculos
      .filter((v) => v.ativo && v.unidadeId === sol.unidadeId)
      .map((v) => v.perfil);

    return fase3Repository.triarSolicitacao(
      token,
      user.id,
      actorRoles,
      id,
      body,
    );
  });

  app.post('/api/v1/solicitacoes/:id/transicao', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = SolicitacaoTransicaoSchema.parse(request.body);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');

    const actorRoles = user.vinculos
      .filter((v) => v.ativo && v.unidadeId === sol.unidadeId)
      .map((v) => v.perfil);

    const isOwner = sol.solicitanteId === user.id;
    if (actorRoles.length === 0 && !isOwner) {
      throw new ApiError(403, 'Sem permissão nesta unidade.');
    }

    return fase3Repository.transicionarSolicitacao(
      token,
      user.id,
      actorRoles,
      id,
      body,
    );
  });
};
