import fp from 'fastify-plugin';
import { Registry, collectDefaultMetrics, Histogram, Counter } from 'prom-client';

/**
 * Expone métricas en formato Prometheus en `GET /metrics`.
 *
 * Cualquier sistema de monitorización (Prometheus, Grafana Agent…) puede leerlas
 * para construir dashboards y alertas. Incluimos:
 *  - Métricas por defecto del proceso (CPU, memoria, event loop, GC).
 *  - Histograma de latencia HTTP por método/ruta/estado (para p95/p99).
 *  - Contador de peticiones por estado.
 */
export const metricsPlugin = fp((fastify, _opts, done) => {
  const registry = new Registry();
  registry.setDefaultLabels({ service: 'finvault-api' });
  collectDefaultMetrics({ register: registry });

  const httpDuration = new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duración de las peticiones HTTP en segundos',
    labelNames: ['method', 'route', 'status'] as const,
    buckets: [0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5],
    registers: [registry],
  });

  const httpTotal = new Counter({
    name: 'http_requests_total',
    help: 'Total de peticiones HTTP',
    labelNames: ['method', 'route', 'status'] as const,
    registers: [registry],
  });

  fastify.addHook('onResponse', (request, reply, hookDone) => {
    // Usamos el patrón de ruta (no la URL con ids) para no explotar la cardinalidad.
    const route = request.routeOptions.url ?? request.url;
    const labels = {
      method: request.method,
      route,
      status: String(reply.statusCode),
    };
    httpDuration.observe(labels, reply.elapsedTime / 1000);
    httpTotal.inc(labels);
    hookDone();
  });

  fastify.get('/metrics', async (_request, reply) => {
    reply.header('Content-Type', registry.contentType);
    return registry.metrics();
  });

  done();
});
