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

  // Apagado controlado: deja de aceptar conexiones nuevas pero TERMINA las que
  // están en curso (Fastify `close` drena las peticiones activas y dispara los
  // hooks onClose: BD, Redis, colas, sockets). Si tarda demasiado, forzamos la
  // salida para no quedar colgados durante un deploy.
  let shuttingDown = false;
  const SHUTDOWN_TIMEOUT_MS = 10_000;

  const closeGracefully = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info(`Recibida señal ${signal}, cerrando servidor...`);

    const forceExit = setTimeout(() => {
      app.log.error('Cierre forzado: se agotó el tiempo de apagado');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    try {
      await app.close();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (err) {
      app.log.error(err, 'Error durante el apagado');
      process.exit(1);
    }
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
