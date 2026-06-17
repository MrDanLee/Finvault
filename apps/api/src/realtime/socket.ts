import fp from 'fastify-plugin';
import { Server as SocketServer } from 'socket.io';

/**
 * Integra Socket.io con el servidor HTTP de Fastify.
 *
 * Un WebSocket es como un teléfono: una vez establecida la conexión, servidor y
 * cliente pueden enviarse mensajes en cualquier momento sin volver a "llamar"
 * (a diferencia de HTTP, donde cada petición es una carta nueva).
 *
 * Aquí solo creamos el servidor y lo decoramos en la instancia (`fastify.io`).
 * La autenticación y las salas por usuario se añaden en el siguiente commit.
 */
export const socketPlugin = fp(
  (fastify, _opts, done) => {
    const io = new SocketServer(fastify.server, {
      // Solo el frontend conocido puede abrir el WebSocket.
      cors: { origin: fastify.env.WEB_URL, credentials: true },
      // Ping cada 25s; si el cliente no responde en 20s, se considera caído.
      pingInterval: 25_000,
      pingTimeout: 20_000,
    });

    io.on('connection', (socket) => {
      fastify.log.debug({ socketId: socket.id }, 'Socket conectado');
      socket.on('disconnect', (reason) => {
        fastify.log.debug({ socketId: socket.id, reason }, 'Socket desconectado');
      });
    });

    fastify.decorate('io', io);

    // Cerramos el servidor de sockets antes de apagar Fastify para no dejar
    // conexiones colgadas ni handles abiertos en los tests.
    fastify.addHook('onClose', async () => {
      await io.close();
    });

    done();
  },
  { name: 'socket' },
);
