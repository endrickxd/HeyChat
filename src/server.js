const express = require('express');
const http = require('node:http');
const { Server } = require('socket.io');
const path = require('node:path');
const loadEnv = require('./config/loadEnv');
const securityHeaders = require('./middleware/securityHeaders');
const registerChatHandlers = require('./sockets/chatHandlers');
const { PUBLIC_DIR } = require('./config/security');

loadEnv();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 3 * 1024 * 1024,
  perMessageDeflate: false,
  serveClient: true,
  cors: { origin: false },
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    const host = req.headers.host;
    if (!origin) return callback(null, true);
    try {
      const originHost = new URL(origin).host;
      callback(null, originHost === host);
    } catch {
      callback('Invalid origin', false);
    }
  },
});

app.disable('x-powered-by');
app.use(securityHeaders);
app.use(express.static(PUBLIC_DIR, {
  dotfiles: 'deny',
  etag: true,
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  index: 'index.html',
}));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
app.use((_req, res) => res.status(404).json({ error: 'Recurso no encontrado.' }));

io.on('connection', (socket) => registerChatHandlers(io, socket));

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`Heychat disponible en http://${HOST}:${PORT}`);
});

function shutdown(signal) {
  console.log(`${signal}: cerrando Heychat...`);
  io.close(() => server.close(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
