import { app } from './app';
import { env } from './config/env';
import { pool, testDatabaseConnection } from './config/database';

async function bootstrap(): Promise<void> {
  await testDatabaseConnection();
  console.log('[MySQL] Pool de conexões inicializado com sucesso.');

  const server = app.listen(env.PORT, () => {
    console.log(`[Server] RH System API rodando em http://localhost:${env.PORT}/api/v1`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[${signal}] Encerrando servidor com segurança...`);
    server.close(async () => {
      await pool.end();
      console.log('[MySQL] Pool encerrado.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[Bootstrap Error]:', err);
  process.exit(1);
});