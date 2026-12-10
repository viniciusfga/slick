// ─────────────────────────────────────────────────────────────────────────────
// socket.ts — Cliente Socket.IO (singleton)
// Conecta automaticamente via proxy Vite ou VITE_SERVER_URL
// ─────────────────────────────────────────────────────────────────────────────

import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../types/lobby';

export type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: TypedSocket | null = null;

export function getServerBaseUrl(): string {
  return (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');
}

export function getSocket(): TypedSocket {
  if (!socket) {
    // Se VITE_SERVER_URL estiver definido, usa-o.
    // Caso contrário, em desenvolvimento com Vite, conecta à mesma origem
    // (o proxy do Vite repassa /socket.io para o backend na porta 3001).
    const serverUrl = getServerBaseUrl();

    socket = io(serverUrl, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('[Socket.IO] Conectado! ID:', socket?.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('[Socket.IO] Desconectado:', reason);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket.IO] Erro de conexão:', err.message);
    });
  }

  return socket;
}

