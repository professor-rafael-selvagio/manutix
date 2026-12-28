import { HealthResponseSchema } from '@manutix/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';

describe('GET /api/v1/health', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      PORT: '3333',
      HOST: '127.0.0.1',
      CORS_ORIGINS: 'http://localhost:3000',
    });
    app = await buildApp({ env, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('retorna HTTP 200, headers de segurança e payload compatível com HealthResponseSchema', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/health',
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');

    const body = response.json();
    const parsed = HealthResponseSchema.safeParse(body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.service).toBe('manutix-api');
      expect(parsed.data.status).toBe('ok');
      expect(parsed.data.supabase).toBe('unconfigured');
    }
  });
});
