// ─────────────────────────────────────────────────────────────────────────────
// socket.ts — Configuração e inicialização do Socket.IO
// ─────────────────────────────────────────────────────────────────────────────

import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from './rooms/roomTypes.js';
import { registerHostEvents } from './events/hostEvents.js';
import { registerPlayerEvents } from './events/playerEvents.js';
import { registerStateEvents } from './events/stateEvents.js';
import { registerQuizEvents } from './events/quizEvents.js';

const EXTRA_CORS_ORIGINS = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const LOCAL_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|[\w-]+\.local|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  return LOCAL_ORIGIN_RE.test(origin) || EXTRA_CORS_ORIGINS.includes(origin);
}

export function createSocketServer(
  httpServer: HttpServer,
): SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData> {
  const io = new SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin bloqueada: ${origin}`));
        }
      },
      methods: ['GET', 'POST'],
    },
    // Configurações de reconexão
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Conectado: ${socket.id}`);

    // Registra handlers de host, aluno e sincronização de estado no mesmo socket
    // O servidor determina o papel pelo contexto, não pelo cliente
    registerHostEvents(io, socket);
    registerPlayerEvents(io, socket);
    registerStateEvents(io, socket);
    registerQuizEvents(io, socket);

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.IO] Desconectado: ${socket.id} (${reason})`);
    });
  });

  return io;
}

