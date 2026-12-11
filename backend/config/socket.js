import { Server } from 'socket.io';
import { AUTH_COOKIE_NAME } from './auth.js';
import User from '../models/User.js';
import { sanitizeUser } from '../services/authService.js';
import { parseCookies } from '../utils/cookies.js';
import { verifyAuthToken } from '../utils/generateToken.js';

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
 * Initialize Socket.IO on the HTTP server with environment-driven CORS and
 * minimal handshake authentication so unauthenticated connections are rejected.
 * Real-time notification events and rooms will be added in M9.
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

  return io;
}
