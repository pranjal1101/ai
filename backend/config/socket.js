import { Server } from 'socket.io';
import { AUTH_COOKIE_NAME } from './auth.js';
import User from '../models/User.js';
import { sanitizeUser } from '../services/authService.js';
import { parseCookies } from '../utils/cookies.js';
import { verifyAuthToken } from '../utils/generateToken.js';

let activeIoServer = null;

export function getUserNotificationRoom(userId) {
  return `user:${String(userId)}`;
}

export function setSocketServer(io) {
  activeIoServer = io || null;
}

export function getSocketServer() {
  return activeIoServer;
}

/**
 * Emit an event exclusively to a single authenticated user's server-assigned room.
 */
export function emitToUser(userId, eventName, payload, ioInstance = activeIoServer) {
  if (!ioInstance || !userId || !eventName) {
    return false;
  }
  ioInstance.to(getUserNotificationRoom(userId)).emit(eventName, payload);
  return true;
}

/**
 * Socket.IO handshake authentication middleware.
 * Rejects unauthenticated connections and attaches safe user data on valid JWT.
 */
export async function authenticateSocket(socket, next) {
  try {
    const cookies = parseCookies(socket.handshake.headers?.cookie);
    const token = cookies[AUTH_COOKIE_NAME] || socket.handshake.auth?.token;

    if (typeof token !== 'string' || token.trim() === '') {
      return next(new Error('Authentication required'));
    }

    const decoded = verifyAuthToken(token);
    if (!decoded?.sub) {
      return next(new Error('Authentication failed'));
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new Error('Authentication failed'));
    }

    socket.data.user = sanitizeUser(user);
    return next();
  } catch {
    return next(new Error('Authentication failed'));
  }
}

/**
 * Reject any client attempt to manually join/subscribe to arbitrary rooms.
 */
function handleUnauthorizedSubscription(socket, ack) {
  const errorPayload = {
    code: 'FORBIDDEN',
    message: 'Arbitrary room subscriptions are not permitted',
  };
  if (typeof ack === 'function') {
    ack(errorPayload);
  }
  socket.emit('notification:error', errorPayload);
}

/**
 * Initialize Socket.IO on the HTTP server with environment-driven CORS,
 * handshake authentication, and server-controlled per-user notification rooms.
 */
export function initializeSocket(httpServer, allowedOrigins = []) {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : false,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const authenticatedUserId = socket.data?.user?.id;
    if (!authenticatedUserId) {
      socket.disconnect(true);
      return;
    }

    socket.join(getUserNotificationRoom(authenticatedUserId));

    socket.on('join', (_room, ack) => handleUnauthorizedSubscription(socket, ack));
    socket.on('subscribe', (_room, ack) =>
      handleUnauthorizedSubscription(socket, ack)
    );
    socket.on('room:join', (_room, ack) =>
      handleUnauthorizedSubscription(socket, ack)
    );
  });

  setSocketServer(io);
  return io;
}
