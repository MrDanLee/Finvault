import fp from 'fastify-plugin';
import { Server as SocketServer } from 'socket.io';
import type { AccessTokenPayload } from '../services/token.service.js';
import { userRoom } from './emit.js';

/** Datos que asociamos a cada socket tras autenticarlo. */
interface SocketData {
  userId: string;
}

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

    // Middleware de autenticación: igual que las rutas HTTP, los WebSockets
    // exigen un access token válido. El cliente lo envía en el handshake
    // (`auth.token`). Si es inválido, rechazamos la conexión.
    io.use((socket, next) => {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) {
        next(new Error('No autenticado'));
        return;
      }
      try {
        const payload = fastify.jwt.verify<AccessTokenPayload>(token);
        (socket.data as SocketData).userId = payload.sub;
        next();
      } catch {
        next(new Error('Token inválido'));
      }
    });

    io.on('connection', (socket) => {
      const { userId } = socket.data as SocketData;
      // Cada usuario tiene su propia "sala": así podemos enviarle eventos a él
      // (y a todas sus pestañas/dispositivos) sin filtrarlos a otros usuarios.
      void socket.join(userRoom(userId));
      fastify.log.debug({ socketId: socket.id, userId }, 'Socket conectado');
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
