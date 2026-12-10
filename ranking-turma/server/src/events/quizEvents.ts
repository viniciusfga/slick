// ─────────────────────────────────────────────────────────────────────────────
// quizEvents.ts — Sincronização em tempo real de Questionários via Socket.IO
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../rooms/roomTypes.js';
import {
  getQuizzesSnapshot,
  importQuizzes,
  removeQuiz,
  upsertQuiz,
} from '../storage/quizStore.js';
import { isAdminSocket } from '../security.js';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export function registerQuizEvents(_io: AppServer, socket: AppSocket): void {
  socket.on('quizzes:get', (cb) => {
    if (!isAdminSocket(socket)) {
      cb({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }
    const snap = getQuizzesSnapshot();
    cb({ ok: true, quizzes: snap.quizzes, revision: snap.revision });
  });

  socket.on('quizzes:save', async ({ quiz }, cb) => {
    if (!isAdminSocket(socket)) {
      cb?.({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }
    const res = await upsertQuiz(quiz);
    if (!res.ok) {
      cb?.({ ok: false, error: res.error });
      return;
    }

    socket.broadcast.emit('quizzes:updated', {
      quizzes: res.quizzes,
      revision: res.revision,
      sourceSocketId: socket.id,
    });
    cb?.({ ok: true, quiz: res.quiz, quizzes: res.quizzes, revision: res.revision });
  });

  socket.on('quizzes:delete', async ({ id }, cb) => {
    if (!isAdminSocket(socket)) {
      cb?.({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }
    const res = await removeQuiz(id);
    if (!res.ok) {
      cb?.({ ok: false, error: res.error });
      return;
    }

    socket.broadcast.emit('quizzes:updated', {
      quizzes: res.quizzes,
      revision: res.revision,
      sourceSocketId: socket.id,
    });
    cb?.({ ok: true, quizzes: res.quizzes, revision: res.revision });
  });

  socket.on('quizzes:import', async ({ quizzes }, cb) => {
    if (!isAdminSocket(socket)) {
      cb?.({ ok: false, error: 'Acesso restrito ao painel do professor.' });
      return;
    }
    const res = await importQuizzes(quizzes);
    if (!res.ok) {
      cb?.({ ok: false, error: res.error });
      return;
    }

    socket.broadcast.emit('quizzes:updated', {
      quizzes: res.quizzes,
      revision: res.revision,
      sourceSocketId: socket.id,
    });
    cb?.({
      ok: true,
      importedCount: res.importedCount,
      quizzes: res.quizzes,
      revision: res.revision,
    });
  });
}
