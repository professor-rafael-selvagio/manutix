import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp({ env });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Encerrando API Manutix...');
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    app.log.info(
      `Manutix API pronta em http://${env.HOST}:${env.PORT} (Docs em /docs)`,
    );
  } catch (err) {
    app.log.error(err, 'Falha ao iniciar a API Manutix');
    process.exit(1);
  }
}

void start();
