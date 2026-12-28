import { HealthResponseSchema } from '@manutix/shared';
import type { FastifyPluginAsync } from 'fastify';
import type { AppEnv } from '../config/env.js';
import {
  checkSupabaseHealth,
  createSupabaseServerClient,
} from '../lib/supabase.js';

export interface HealthRouteOptions {
  env: AppEnv;
}

export const healthRoutes: FastifyPluginAsync<HealthRouteOptions> = async (
  app,
  opts,
) => {
  const supabaseClient = createSupabaseServerClient(opts.env);

  app.get(
    '/api/v1/health',
    {
      schema: {
        tags: ['Sistema'],
        summary: 'Healthcheck da API Manutix',
        description:
          'Verifica disponibilidade da API e conectividade com o Supabase.',
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string', enum: ['ok', 'degraded'] },
              service: { type: 'string' },
              version: { type: 'string' },
              environment: { type: 'string' },
              timestamp: { type: 'string' },
              supabase: {
                type: 'string',
                enum: ['connected', 'unconfigured', 'error'],
              },
            },
          },
        },
      },
    },
    async (_request, reply) => {
      const supabase = await checkSupabaseHealth(supabaseClient);
      const status = supabase === 'error' ? 'degraded' : 'ok';

      const payload = HealthResponseSchema.parse({
        status,
        service: 'manutix-api',
        version: '0.1.0',
        environment: opts.env.NODE_ENV,
        timestamp: new Date().toISOString(),
        supabase,
      });

      return reply.code(200).send(payload);
    },
  );
};
