import 'dotenv/config';
import http from 'node:http';
import app, { getAllowedOrigins } from './app.js';
import { initializeSocket } from './config/socket.js';

const PORT = Number(process.env.PORT) || 5000;

const server = http.createServer(app);
const io = initializeSocket(server, getAllowedOrigins());

app.set('io', io);

server.listen(PORT, () => {
  console.log(
    `MarketPulse backend listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`
  );
});
