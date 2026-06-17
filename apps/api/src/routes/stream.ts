import type { FastifyPluginAsync } from 'fastify';
import type { AccessTokenPayload } from '../services/token.service.js';
import { dashboardSummary } from '../services/stats.service.js';

/** Intervalo de actualización del stream del dashboard. */
const PUSH_INTERVAL_MS = 15_000;

/**
 * Server-Sent Events (SSE) para el dashboard.
 *
 * SSE es como un WebSocket pero en un solo sentido: el servidor empuja datos al
 * cliente sobre una conexión HTTP que se mantiene abierta. Es más simple que un
 * WebSocket cuando el cliente solo necesita *recibir* (un dashboard que se
 * refresca solo). El navegador lo consume con `EventSource`.
 *
 * Como `EventSource` no permite cabeceras personalizadas, el access token viaja
 * en la query string (`?token=`).
 */
export const streamRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/stream/dashboard', (request, reply) => {
    const token = (request.query as { token?: string }).token;
    if (!token) {
      void reply.unauthorized('Token ausente');
      return;
    }

    let userId: string;
    try {
      userId = fastify.jwt.verify<AccessTokenPayload>(token).sub;
    } catch {
      void reply.unauthorized('Token inválido');
      return;
    }

    // Tomamos el control de la respuesta cruda: Fastify no la cerrará por su cuenta.
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const push = async (): Promise<void> => {
      try {
        const summary = await dashboardSummary(fastify.prisma, userId);
        reply.raw.write(`event: summary\ndata: ${JSON.stringify(summary)}\n\n`);
      } catch (err) {
        fastify.log.warn({ err }, 'Error generando SSE del dashboard');
      }
    };

    void push();
    const interval = setInterval(() => void push(), PUSH_INTERVAL_MS);
    // Comentario de heartbeat para mantener viva la conexión a través de proxies.
    const heartbeat = setInterval(() => reply.raw.write(': ping\n\n'), 30_000);

    request.raw.on('close', () => {
      clearInterval(interval);
      clearInterval(heartbeat);
    });
  });
};
