import fp from 'fastify-plugin';
import { sanitizeDeep } from '../utils/sanitize.js';

/**
 * Hook global que sanea el cuerpo de cada petición antes de validarlo:
 * elimina bytes nulos / caracteres de control y recorta los strings.
 * La validación de forma y tipos sigue siendo responsabilidad de Zod.
 */
export const sanitizePlugin = fp(async (fastify) => {
  fastify.addHook('preValidation', async (request) => {
    if (request.body && typeof request.body === 'object') {
      request.body = sanitizeDeep(request.body);
    }
  });
});
