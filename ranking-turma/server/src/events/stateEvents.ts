// ─────────────────────────────────────────────────────────────────────────────
// stateEvents.ts — Sincronização em tempo real de Turmas/Ranking via Socket.IO
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../rooms/roomTypes.js';
import {
  getStateSnapshot,
  saveState,
  seedStateIfEmpty,
} from '../storage/stateStore.js';
import { isAdminSocket } from '../security.js';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export function registerStateEvents(_io: AppServer, socket: AppSocket): void {
  // ── state:get ──────────────────────────────────────────────────────────────
  socket.on('state:get', (cb) => {
    const snapshot = getStateSnapshot();
    cb({ ok: true, state: snapshot.state, hasPersistedData: snapshot.hasPersistedData });
  });

  // ── state:seed (migração automática do localStorage no primeiro acesso) ────
  socket.on('state:seed', async ({ state }, cb) => {
    if (!isAdminSocket(socket)) {
      cb?.({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }

    const result = await seedStateIfEmpty(state);
    if (!result.ok) {
      cb?.({ ok: false, error: result.error });
      return;
    }

    if (result.seeded) {
      socket.broadcast.emit('state:updated', { state: result.state, sourceSocketId: socket.id });
    }

    cb?.({ ok: true, state: result.state, seeded: result.seeded });
  });

  // ── state:sync ─────────────────────────────────────────────────────────────
  socket.on('state:sync', async ({ state }, cb) => {
    if (!isAdminSocket(socket)) {
      cb?.({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }

    const result = await saveState(state);
    if (!result.ok) {
      cb?.({ ok: false, error: result.error });
      return;
    }

    // Propaga instantaneamente para outros dispositivos conectados (ex: Projetor, tablet, celular)
    socket.broadcast.emit('state:updated', { state: result.state, sourceSocketId: socket.id });
    cb?.({ ok: true, state: result.state });
  });
}
