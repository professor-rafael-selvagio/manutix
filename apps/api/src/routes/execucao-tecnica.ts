import {
  AssumirSolicitacaoSchema,
  ConcluirSolicitacaoSchema,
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
import type { Fase4Repository } from '../repositories/fase4-repository.js';

export interface ExecucaoTecnicaRouteOptions {
  fase1Repository: Fase1Repository;
  fase2Repository: Fase2Repository;
  fase4Repository: Fase4Repository;
}

const IdParamSchema = z.object({ id: z.string().uuid() });
const FilaQuerySchema = z.object({
  unidadeId: z.string().uuid(),
  aba: z.enum(['MEUS', 'DISPONIVEIS', 'HISTORICO']).default('MEUS'),
});
const MateriaisQuerySchema = z.object({
  q: z.string().optional(),
});

export const execucaoTecnicaRoutes: FastifyPluginAsync<
  ExecucaoTecnicaRouteOptions
> = async (app, { fase1Repository, fase2Repository, fase4Repository }) => {
  app.get('/api/v1/manutencao/fila', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const query = FilaQuerySchema.parse(request.query);
    assertUnitRole(user, query.unidadeId, ['MANUTENCAO', 'GESTOR']);

    const solicitacoes = await fase4Repository.listFilaManutencao(
      token,
      user.id,
      query.unidadeId,
      query.aba,
    );
    return { solicitacoes };
  });

  app.post('/api/v1/solicitacoes/:id/assumir', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = AssumirSolicitacaoSchema.parse(request.body ?? {});

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');
    assertUnitRole(user, sol.unidadeId, ['MANUTENCAO', 'GESTOR']);

    return fase4Repository.assumirSolicitacao(
      token,
      user.id,
      id,
      body.iniciarExecucao,
    );
  });

  app.post('/api/v1/solicitacoes/:id/concluir', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const body = ConcluirSolicitacaoSchema.parse(request.body);

    const sol = await fase2Repository.getSolicitacaoDetalhe(token, id);
    if (!sol) throw new ApiError(404, 'Solicitação não encontrada.');
    assertUnitRole(user, sol.unidadeId, ['MANUTENCAO', 'GESTOR']);

    return fase4Repository.concluirSolicitacao(token, user.id, id, body);
  });

  app.get('/api/v1/solicitacoes/:id/servicos', async (request) => {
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
      throw new ApiError(
        403,
        'Sem permissão para consultar os serviços executados.',
      );
    }

    const servicos = await fase4Repository.listServicosSolicitacao(token, id);
    return { servicos };
  });

  app.get('/api/v1/unidades/:id/materiais-sugestoes', async (request) => {
    const { token, user } = await authenticateRequest(request, fase1Repository);
    const { id } = IdParamSchema.parse(request.params);
    const query = MateriaisQuerySchema.parse(request.query);
    assertUnitRole(user, id, ['MANUTENCAO', 'GESTOR']);

    const sugestoes = await fase4Repository.sugerirMateriais(
      token,
      id,
      query.q,
    );
    return { sugestoes };
  });
};
