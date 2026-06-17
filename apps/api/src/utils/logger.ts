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
    // Campos base en TODOS los logs: facilita filtrar por servicio/entorno en
    // herramientas de observabilidad (Loki, Datadog…).
    base: { service: 'finvault-api', env: env.NODE_ENV },
    // No registrar nunca cabeceras sensibles.
    redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["set-cookie"]'],
    // Serializers compactos: solo lo útil de cada petición/respuesta.
    serializers: {
      req(req: { id: string; method: string; url: string }) {
        return { id: req.id, method: req.method, url: req.url };
      },
      res(res: { statusCode: number }) {
        return { statusCode: res.statusCode };
      },
    },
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
