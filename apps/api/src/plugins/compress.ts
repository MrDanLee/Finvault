import fp from 'fastify-plugin';
import compress from '@fastify/compress';

/**
 * Comprime las respuestas (gzip / brotli) antes de enviarlas. Reduce el tamaño
 * de transferencia ~70% en JSON, acelerando la carga en redes lentas. El cliente
 * indica qué codificación acepta con la cabecera `Accept-Encoding`.
 *
 * `threshold` evita comprimir respuestas pequeñas (el overhead no compensa).
 */
export const compressPlugin = fp(async (fastify) => {
  await fastify.register(compress, {
    global: true,
    encodings: ['br', 'gzip', 'deflate'],
    threshold: 1024,
  });
});
