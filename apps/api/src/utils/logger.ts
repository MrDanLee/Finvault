import type { LoggerOptions } from 'pino';

/**
 * Configuración del logger Pino según el entorno.
 * En desarrollo usamos `pino-pretty` para logs legibles y coloreados;
 * en producción emitimos JSON estructurado para herramientas de observabilidad.
 */
export function buildLoggerOptions(env: {
  NODE_ENV: string;
  LOG_LEVEL: string;
}): LoggerOptions | boolean {
  if (env.NODE_ENV === 'test') {
    return false;
  }

  const base: LoggerOptions = {
    level: env.LOG_LEVEL,
    // No registrar nunca cabeceras sensibles
    redact: ['req.headers.authorization', 'req.headers.cookie'],
  };

  if (env.NODE_ENV === 'development') {
    return {
      ...base,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname',
        },
      },
    };
  }

  return base;
}
