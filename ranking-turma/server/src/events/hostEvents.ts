// ─────────────────────────────────────────────────────────────────────────────
// hostEvents.ts — Handlers dos eventos do professor (host)
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../rooms/roomTypes.js';
import {
  configureRoom,
  createRoom,
  endRoom,
  getParticipants,
  getRoom,
  getRoomConfig,
  reconnectHost,
  startRoom,
} from '../rooms/roomManager.js';
import { getQuizzesSnapshot } from '../storage/quizStore.js';
import {
  advanceQuizPhase,
  buildQuizPublicState,
  clearQuizForRoom,
  getRoomSelectedQuiz,
  setRoomSelectedQuiz,
  startQuizForRoom,
  toQuizSummary,
} from '../quiz/quizEngine.js';
import { createRateLimiter, getSocketIp, isAdminSocket, safeEqual } from '../security.js';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/** Timers de desconexão temporária do host (permite recarregar a página sem fechar a sala) */
const hostDisconnectTimers = new Map<string, NodeJS.Timeout>();
const HOST_DISCONNECT_GRACE_MS = 25 * 1000; // 25 segundos
const createRoomLimiter = createRateLimiter(20, 60 * 1000);

export function registerHostEvents(io: AppServer, socket: AppSocket): void {
  // ── room:create ────────────────────────────────────────────────────────────
  socket.on('room:create', (cb) => {
    if (!isAdminSocket(socket)) {
      cb({ ok: false, error: 'Apenas o professor pode criar uma sala.' });
      return;
    }

    if (!createRoomLimiter.check(getSocketIp(socket))) {
      cb({ ok: false, error: 'Muitas salas criadas em pouco tempo. Aguarde um momento.' });
      return;
    }

    try {
      // Se o socket já tinha uma sala ativa, encerra e limpa eventual timer
      if (socket.data.hostPin) {
        const prevPin = socket.data.hostPin;
        const prevTimer = hostDisconnectTimers.get(prevPin);
        if (prevTimer) {
          clearTimeout(prevTimer);
          hostDisconnectTimers.delete(prevPin);
        }
        const prevRoom = getRoom(prevPin);
        if (prevRoom && prevRoom.hostSocketId === socket.id && prevRoom.status !== 'ENDED') {
          clearQuizForRoom(prevPin);
          endRoom(prevPin, socket.id, prevRoom.hostToken);
          io.to(prevPin).emit('room:ended');
        }
        socket.leave(prevPin);
      }

      const room = createRoom(socket.id);
      socket.data.hostPin = room.pin;

      // Entra na "socket room" do Socket.IO com o PIN como nome
      socket.join(room.pin);

      cb({ ok: true, pin: room.pin, hostToken: room.hostToken });
      console.log(`[HostEvents] room:create → PIN ${room.pin}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao criar sala.';
      cb({ ok: false, error: message });
    }
  });

  // ── room:host-reconnect ────────────────────────────────────────────────────
  socket.on('room:host-reconnect', ({ pin, hostToken }, cb) => {
    const result = reconnectHost(pin, hostToken, socket.id);
    if (!result.ok) {
      cb({ ok: false, error: result.error });
      return;
    }

    const timer = hostDisconnectTimers.get(pin);
    if (timer) {
      clearTimeout(timer);
      hostDisconnectTimers.delete(pin);
      console.log(`[HostEvents] Timer de encerramento cancelado para sala ${pin}`);
    }

    socket.data.hostPin = pin;
    socket.join(pin);

    const selected = getRoomSelectedQuiz(pin);
    const quizState = buildQuizPublicState(pin);

    cb({
      ok: true,
      pin,
      participants: getParticipants(pin),
      status: result.room.status,
      config: getRoomConfig(result.room),
      selectedQuiz: selected ? toQuizSummary(selected) : null,
      quizState,
    });

    // Envia lista atualizada de participantes para o host
    socket.emit('room:participants', getParticipants(pin));
    console.log(`[HostEvents] room:host-reconnect → Sucesso para sala ${pin}`);
  });

  // ── room:configure ─────────────────────────────────────────────────────────
  socket.on('room:configure', ({ pin, hostToken, joinMode, classId }, cb) => {
    const res = configureRoom(pin, socket.id, hostToken, { joinMode, classId });
    if (!res.ok) {
      cb?.({ ok: false, error: res.error });
      return;
    }

    io.to(pin).emit('room:config-updated', { config: res.config });
    cb?.({ ok: true, config: res.config });
  });

  // ── room:select-quiz ───────────────────────────────────────────────────────
  socket.on('room:select-quiz', ({ pin, hostToken, quizId }, cb) => {
    const room = getRoom(pin);
    if (!room) {
      cb?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }

    const isAuthorized = room.hostSocketId === socket.id || safeEqual(hostToken, room.hostToken);
    if (!isAuthorized) {
      cb?.({ ok: false, error: 'Apenas o professor pode selecionar o questionário.' });
      return;
    }

    if (room.status !== 'WAITING') {
      cb?.({ ok: false, error: 'Não é possível trocar o questionário após iniciar a atividade.' });
      return;
    }

    if (!quizId) {
      setRoomSelectedQuiz(pin, null);
      io.to(pin).emit('room:quiz-selected', { quiz: null });
      cb?.({ ok: true, quiz: null });
      return;
    }

    const { quizzes } = getQuizzesSnapshot();
    const found = quizzes.find((q) => q.id === quizId);
    if (!found) {
      cb?.({ ok: false, error: 'Questionário não encontrado.' });
      return;
    }

    setRoomSelectedQuiz(pin, found);
    const summary = toQuizSummary(found);
    io.to(pin).emit('room:quiz-selected', { quiz: summary });
    cb?.({ ok: true, quiz: summary });
  });

  // ── room:start ─────────────────────────────────────────────────────────────
  socket.on('room:start', ({ pin, hostToken }, cb) => {
    const result = startRoom(pin, socket.id, hostToken);

    if (!result.ok) {
      cb({ ok: false, error: result.error });
      return;
    }

    // Notifica todos na sala (host + alunos)
    io.to(pin).emit('room:started');
    // Se houver um questionário vinculado à sala, inicia a máquina de estados do Quiz ao Vivo
    startQuizForRoom(io, pin);

    cb({ ok: true });
    console.log(`[HostEvents] room:start → sala ${pin} iniciada`);
  });

  // ── quiz:next ──────────────────────────────────────────────────────────────
  socket.on('quiz:next', ({ pin, hostToken }, cb) => {
    const room = getRoom(pin);
    if (!room) {
      cb?.({ ok: false, error: 'Sala não encontrada.' });
      return;
    }

    const isAuthorized = room.hostSocketId === socket.id || safeEqual(hostToken, room.hostToken);
    if (!isAuthorized) {
      cb?.({ ok: false, error: 'Acesso negado.' });
      return;
    }

    const res = advanceQuizPhase(io, pin);
    cb?.(res);
  });

  // ── room:end ───────────────────────────────────────────────────────────────
  socket.on('room:end', ({ pin, hostToken }, cb) => {
    const result = endRoom(pin, socket.id, hostToken);

    if (!result.ok) {
      cb({ ok: false, error: result.error });
      return;
    }

    clearQuizForRoom(pin);

    // Cancela eventual timer pendente
    const timer = hostDisconnectTimers.get(pin);
    if (timer) {
      clearTimeout(timer);
      hostDisconnectTimers.delete(pin);
    }

    // Notifica todos na sala que ela foi encerrada
    io.to(pin).emit('room:ended');
    socket.data.hostPin = undefined;
    cb({ ok: true });
    console.log(`[HostEvents] room:end → sala ${pin} encerrada`);
  });

  // ── Desconexão do host ─────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const pin = socket.data.hostPin;
    if (!pin) return;

    const room = getRoom(pin);
    // Ignora se a sala já encerrou ou se o host já reconectou em outro socket (evita race condition)
    if (!room || room.status === 'ENDED' || room.hostSocketId !== socket.id) return;

    // Substitui eventual timer antigo antes de agendar novo
    const existingTimer = hostDisconnectTimers.get(pin);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    console.log(`[HostEvents] Host desconectou temporariamente da sala ${pin}. Aguardando ${HOST_DISCONNECT_GRACE_MS / 1000}s para reconexão...`);

    const disconnectedSocketId = socket.id;

    // Inicia janela de tolerância para reconexão
    const timer = setTimeout(() => {
      hostDisconnectTimers.delete(pin);
      const current = getRoom(pin);
      // Só encerra se nenhum novo socket assumiu o papel de host durante a janela de tolerância
      if (current && current.status !== 'ENDED' && current.hostSocketId === disconnectedSocketId) {
        clearQuizForRoom(pin);
        endRoom(pin, disconnectedSocketId, current.hostToken);
        io.to(pin).emit('room:ended');
        console.log(`[HostEvents] Tolerância expirou: sala ${pin} encerrada.`);
      }
    }, HOST_DISCONNECT_GRACE_MS);

    hostDisconnectTimers.set(pin, timer);
  });
}

/**
 * Emite a lista atualizada de participantes para o host de uma sala.
 */
export function broadcastParticipants(io: AppServer, pin: string): void {
  const participants = getParticipants(pin);
  io.to(pin).emit('room:participants', participants);
}
