import 'dotenv/config';
import http from 'node:http';
import app, { getAllowedOrigins } from './app.js';
import { validateAuthEnv } from './config/auth.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initializeSocket, setSocketServer } from './config/socket.js';
import {
  startFollowUpScheduler,
  stopFollowUpScheduler,
} from './services/followUpScheduler.js';

const PORT = Number(process.env.PORT) || 5000;

let server;
let io;
let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  try {
    await stopFollowUpScheduler();
    if (io) {
      await new Promise((resolve) => io.close(() => resolve()));
      setSocketServer(null);
    }
    if (server && server.listening) {
      await new Promise((resolve) => server.close(() => resolve()));
    }
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error(`Error during shutdown: ${error.message}`);
    process.exit(1);
  }
}

async function startServer() {
  try {
    await connectDB();
    validateAuthEnv();

    server = http.createServer(app);
    io = initializeSocket(server, getAllowedOrigins());
    app.set('io', io);

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    server.listen(PORT, () => {
      console.log(
        `MarketPulse backend listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`
      );
      startFollowUpScheduler();
    });
  } catch (error) {
    console.error(`Backend startup failed: ${error.message}`);
    process.exit(1);
  }
}

startServer();
