import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { ApiError } from './auth/guards.js';
import { loadEnv, type AppEnv } from './config/env.js';
import { createEmailService, type EmailService } from './lib/mailer.js';
import {
  InMemoryFase1Repository,
  SupabaseFase1Repository,
  type Fase1Repository,
} from './repositories/fase1-repository.js';
import {
  InMemoryFase2Repository,
  SupabaseFase2Repository,
  type Fase2Repository,
} from './repositories/fase2-repository.js';
import {
  InMemoryFase3Repository,
  SupabaseFase3Repository,
  type Fase3Repository,
} from './repositories/fase3-repository.js';
import {
  InMemoryFase4Repository,
  SupabaseFase4Repository,
  type Fase4Repository,
} from './repositories/fase4-repository.js';
import {
  InMemoryFase5Repository,
  SupabaseFase5Repository,
  type Fase5Repository,
} from './repositories/fase5-repository.js';
import {
  InMemoryFase6Repository,
  SupabaseFase6Repository,
  type Fase6Repository,
} from './repositories/fase6-repository.js';
import { catalogosRoutes } from './routes/catalogos.js';
import { comunicacaoRoutes } from './routes/comunicacao.js';
import { estruturaRoutes } from './routes/estrutura.js';
import { execucaoTecnicaRoutes } from './routes/execucao-tecnica.js';
import { gestaoSolicitacoesRoutes } from './routes/gestao-solicitacoes.js';
import { healthRoutes } from './routes/health.js';
import { meRoutes } from './routes/me.js';
import { publicOnboardingRoutes } from './routes/public-onboarding.js';
import { relatoriosRoutes } from './routes/relatorios.js';
import { solicitacoesRoutes } from './routes/solicitacoes.js';
import { usuariosRoutes } from './routes/usuarios.js';

export interface BuildAppOptions {
  env?: AppEnv;
  logger?: boolean;
  repository?: Fase1Repository;
  fase2Repository?: Fase2Repository;
  fase3Repository?: Fase3Repository;
  fase4Repository?: Fase4Repository;
  fase5Repository?: Fase5Repository;
  fase6Repository?: Fase6Repository;
  emailService?: EmailService;
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const env = options.env ?? loadEnv();

  const hasSupabase = Boolean(
    env.SUPABASE_URL &&
      (env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY),
  );

  const repository: Fase1Repository =
    options.repository ??
    (hasSupabase
      ? new SupabaseFase1Repository(env)
      : new InMemoryFase1Repository());

  const fase2Repository: Fase2Repository =
    options.fase2Repository ??
    (hasSupabase
      ? new SupabaseFase2Repository(env)
      : new InMemoryFase2Repository());

  const fase3Repository: Fase3Repository =
    options.fase3Repository ??
    (hasSupabase
      ? new SupabaseFase3Repository(env)
      : new InMemoryFase3Repository(
          repository as InMemoryFase1Repository,
          fase2Repository as InMemoryFase2Repository,
        ));

  const fase4Repository: Fase4Repository =
    options.fase4Repository ??
    (hasSupabase
      ? new SupabaseFase4Repository(env)
      : new InMemoryFase4Repository(
          repository as InMemoryFase1Repository,
          fase2Repository as InMemoryFase2Repository,
          fase3Repository as InMemoryFase3Repository,
        ));

  const fase5Repository: Fase5Repository =
    options.fase5Repository ??
    (hasSupabase
      ? new SupabaseFase5Repository(env)
      : new InMemoryFase5Repository(
          repository as InMemoryFase1Repository,
          fase2Repository as InMemoryFase2Repository,
        ));

  const fase6Repository: Fase6Repository =
    options.fase6Repository ??
    (hasSupabase
      ? new SupabaseFase6Repository(env)
      : new InMemoryFase6Repository(
          repository as InMemoryFase1Repository,
          fase2Repository as InMemoryFase2Repository,
        ));

  const emailService = options.emailService ?? createEmailService(env);

  const app = Fastify({
    logger: options.logger ?? env.NODE_ENV !== 'test',
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send({
        error: error.message,
      });
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: error.issues[0]?.message ?? 'Dados de entrada inválidos.',
        issues: error.issues,
      });
    }
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;
    return reply.code(statusCode).send({
      error:
        statusCode >= 500
          ? 'Erro interno no servidor.'
          : (error as Error).message,
    });
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin || env.CORS_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origem não autorizada pelo CORS: ${origin}`), false);
    },
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: '1 minute',
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Manutix API v1',
        description:
          'API REST do sistema Manutix — Gestão inteligente de manutenção.',
        version: '0.1.0',
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });

  await app.register(healthRoutes, { env });
  await app.register(publicOnboardingRoutes, { repository });
  await app.register(meRoutes, { repository });
  await app.register(estruturaRoutes, { repository });
  await app.register(catalogosRoutes, { repository });
  await app.register(usuariosRoutes, { repository });
  await app.register(solicitacoesRoutes, {
    fase1Repository: repository,
    fase2Repository,
  });
  await app.register(gestaoSolicitacoesRoutes, {
    fase1Repository: repository,
    fase2Repository,
    fase3Repository,
  });
  await app.register(execucaoTecnicaRoutes, {
    fase1Repository: repository,
    fase2Repository,
    fase4Repository,
  });
  await app.register(comunicacaoRoutes, {
    fase1Repository: repository,
    fase2Repository,
    fase5Repository,
    emailService,
  });
  await app.register(relatoriosRoutes, {
    fase1Repository: repository,
    fase6Repository,
  });

  return app;
}
