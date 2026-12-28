import { UpdateProfileSchema } from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import { authenticateRequest } from '../auth/guards.js';
import type { Fase1RouteOptions } from './public-onboarding.js';

export const meRoutes: FastifyPluginAsync<Fase1RouteOptions> = async (
  app,
  { repository },
) => {
  app.get('/api/v1/me', async (request) => {
    const { user } = await authenticateRequest(request, repository);
    return { user };
  });

  app.patch('/api/v1/me', async (request) => {
    const { token, user } = await authenticateRequest(request, repository);
    const body = UpdateProfileSchema.parse(request.body);
    const updated = await repository.updateOwnProfile(user.id, token, body);
    return { user: updated };
  });
};
