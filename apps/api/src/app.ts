import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import sensible from '@fastify/sensible';
import { buildLoggerOptions } from './utils/logger.js';
import { compressPlugin } from './plugins/compress.js';
import { requestIdPlugin } from './plugins/request-id.js';
import { sentryPlugin } from './plugins/sentry.js';
import { metricsPlugin } from './plugins/metrics.js';
import { apiVersionPlugin } from './plugins/api-version.js';
import { swaggerPlugin } from './plugins/swagger.js';
import { prismaPlugin } from './plugins/prisma.js';
import { rateLimitPlugin } from './plugins/rate-limit.js';
import { securityPlugin } from './plugins/security.js';
import { sanitizePlugin } from './plugins/sanitize.js';
import { authPlugin } from './plugins/auth.js';
import { oauthPlugin } from './plugins/oauth.js';
import { schedulerPlugin } from './plugins/scheduler.js';
import { queuesPlugin } from './plugins/queues.js';
import { cachePlugin } from './plugins/cache.js';
import { billingPlugin } from './plugins/billing.js';
import { socketPlugin } from './realtime/socket.js';
import { eventSubscribersPlugin } from './events/subscribers.js';
import { healthRoutes } from './routes/health.js';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { accountRoutes } from './routes/accounts.js';
import { transactionRoutes } from './routes/transactions.js';
import { categoryRoutes } from './routes/categories.js';
import { tagRoutes } from './routes/tags.js';
import { recurringRoutes } from './routes/recurring.js';
import { budgetRoutes } from './routes/budgets.js';
import { statsRoutes } from './routes/stats.js';
import { goalRoutes } from './routes/goals.js';
import { notificationRoutes } from './routes/notifications.js';
import { alertRoutes } from './routes/alerts.js';
import { activityRoutes } from './routes/activity.js';
import { flagRoutes } from './routes/flags.js';
import { streamRoutes } from './routes/stream.js';
import { billingRoutes } from './routes/billing.js';
import { webhookRoutes } from './routes/webhooks.js';
import { adminRoutes } from './routes/admin.js';
import type { Env } from './config/env.js';
import type { BillingGateway } from './services/billing/gateway.js';

export interface BuildAppOptions {
  /** Inyecta un gateway de facturación (tests con fake). */
  billing?: BillingGateway | null;
}

/**
 * Construye la instancia de Fastify con sus plugins y rutas registrados.
 * Separar la construcción del arranque (`listen`) permite reutilizar la
 * misma app en los tests sin abrir un puerto real.
 */
export async function buildApp(env: Env, opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(env),
    // Correlation ID por petición: respeta el `x-request-id` entrante (tracing
    // entre servicios) o genera un UUID propio si no viene.
    requestIdHeader: 'x-request-id',
    genReqId: () => randomUUID(),
    disableRequestLogging: false,
  });

  // Configuración accesible desde toda la app
  app.decorate('env', env);

  // Parser de JSON que además conserva el cuerpo crudo en `request.rawBody`.
  // Es imprescindible para verificar la firma de los webhooks de Stripe, que se
  // calcula sobre los bytes exactos recibidos (no sobre el JSON re-serializado).
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
    req.rawBody = body as Buffer;
    const text = (body as Buffer).toString('utf8');
    if (text.length === 0) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(text));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  // Plugins base
  await app.register(sensible);
  await app.register(sentryPlugin);
  await app.register(requestIdPlugin);
  await app.register(metricsPlugin);
  await app.register(apiVersionPlugin);
  await app.register(compressPlugin);
  await app.register(securityPlugin);
  await app.register(rateLimitPlugin);
  await app.register(sanitizePlugin);
  await app.register(prismaPlugin);
  await app.register(authPlugin);
  await app.register(oauthPlugin);
  await app.register(schedulerPlugin);
  await app.register(queuesPlugin);
  await app.register(cachePlugin);
  await app.register(billingPlugin, opts.billing !== undefined ? { gateway: opts.billing } : {});
  await app.register(socketPlugin);
  await app.register(eventSubscribersPlugin);
  // Swagger debe ir antes de las rutas para recolectar sus esquemas.
  await app.register(swaggerPlugin);

  // Rutas
  await app.register(healthRoutes);
  await app.register(authRoutes);
  await app.register(userRoutes);
  await app.register(accountRoutes);
  await app.register(transactionRoutes);
  await app.register(categoryRoutes);
  await app.register(tagRoutes);
  await app.register(recurringRoutes);
  await app.register(budgetRoutes);
  await app.register(statsRoutes);
  await app.register(goalRoutes);
  await app.register(notificationRoutes);
  await app.register(alertRoutes);
  await app.register(activityRoutes);
  await app.register(flagRoutes);
  await app.register(streamRoutes);
  await app.register(billingRoutes);
  await app.register(webhookRoutes);
  await app.register(adminRoutes);

  return app;
}
