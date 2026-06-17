import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';

/**
 * Punto de entrada de la API.
 * 1. Valida las variables de entorno.
 * 2. Construye la app Fastify.
 * 3. Arranca el servidor con apagado controlado (graceful shutdown).
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp(env);

  const closeGracefully = async (signal: string): Promise<void> => {
    app.log.info(`Recibida señal ${signal}, cerrando servidor...`);
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void closeGracefully('SIGINT'));
  process.on('SIGTERM', () => void closeGracefully('SIGTERM'));

  try {
    await app.listen({ port: env.API_PORT, host: env.API_HOST });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void main();
