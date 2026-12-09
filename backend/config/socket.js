import { Server } from 'socket.io';

/**
 * Initialize Socket.IO on the HTTP server with environment-driven CORS.
 * Notification events and socket authentication will be added in M9.
 */
export function initializeSocket(httpServer, allowedOrigins = []) {
  return new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : false,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });
}
