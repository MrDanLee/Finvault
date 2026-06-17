import fp from 'fastify-plugin';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { API_VERSION } from './api-version.js';

/**
 * Documentación OpenAPI 3 autogenerada + Swagger UI navegable.
 *
 * - `GET /docs`      → interfaz para explorar y probar la API.
 * - `GET /docs/json` → especificación OpenAPI (la consumen otras herramientas).
 *
 * Debe registrarse ANTES que las rutas para poder recolectar sus esquemas.
 * Las rutas con esquema (body/response) se documentan automáticamente.
 */
export const swaggerPlugin = fp(async (fastify) => {
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'FinVault API',
        description: 'API del sistema fintech FinVault (pagos y analíticas).',
        version: `${API_VERSION}.0.0`,
      },
      servers: [{ url: fastify.env.API_URL }],
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  });

  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: { docExpansion: 'list', deepLinking: true },
  });
});
