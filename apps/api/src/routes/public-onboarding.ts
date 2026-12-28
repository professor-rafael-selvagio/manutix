import { ValidateAutoRegisterSchema } from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { Fase1Repository } from '../repositories/fase1-repository.js';

export interface Fase1RouteOptions {
  repository: Fase1Repository;
}

export const publicOnboardingRoutes: FastifyPluginAsync<
  Fase1RouteOptions
> = async (app, { repository }) => {
  app.get('/api/v1/public/unidades', async () => {
    const unidades = await repository.listPublicUnidades();
    return { unidades };
  });

  app.post('/api/v1/public/validar-autocadastro', async (request, reply) => {
    const parsed = ValidateAutoRegisterSchema.parse(request.body);
    const result = await repository.validateAutoRegister(parsed);
    return reply.code(200).send(result);
  });
};
