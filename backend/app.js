import express from 'express';
import cors from 'cors';
import apiRoutes from './routes/index.js';
import { csrfProtection } from './middleware/csrfMiddleware.js';
import { ApiError } from './utils/ApiError.js';
import { notFoundHandler, errorHandler } from './middleware/errorMiddleware.js';

const app = express();

// Render runs behind one trusted proxy; this makes req.ip suitable for rate limiting.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

/**
 * Parse comma-separated allowed frontend origins from FRONTEND_URL.
 */
export function getAllowedOrigins() {
  const rawOrigins = process.env.FRONTEND_URL;
  if (rawOrigins && rawOrigins.trim()) {
    return rawOrigins
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }
  return process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173'];
}

export function getCorsAllowedOrigins() {
  const origins = new Set(getAllowedOrigins());
  const rawDemoOrigins = process.env.DEMO_SITE_URL;

  if (rawDemoOrigins !== undefined) {
    for (const origin of rawDemoOrigins
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)) {
      origins.add(origin);
    }
  } else if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5174');
  }

  return Array.from(origins);
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const allowedOrigins = getCorsAllowedOrigins();
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(
        new ApiError(403, 'Origin not allowed by CORS', 'FORBIDDEN')
      );
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(csrfProtection(getAllowedOrigins));

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
