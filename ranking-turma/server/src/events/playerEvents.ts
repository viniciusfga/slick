// ─────────────────────────────────────────────────────────────────────────────
// playerEvents.ts — Handlers dos eventos dos alunos (players)
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../rooms/roomTypes.js';
import {
  disconnectParticipant,
  getRoom,
  getRoomConfig,
  getRoomRoster,
  joinRoom,
  leaveRoom,
} from '../rooms/roomManager.js';
import { broadcastParticipants } from './hostEvents.js';
import {
  buildPlayerFeedback,
  buildQuizPublicState,
  getRoomSelectedQuiz,
  hasParticipantAnsweredCurrentQuestion,
  submitPlayerAnswer,
  toQuizSummary,
} from '../quiz/quizEngine.js';
import { createRateLimiter, getSocketIp } from '../security.js';

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

/** Rate limiting por IP para evitar força bruta de PIN e flood de entradas */
const checkPinLimiter = createRateLimiter(30, 60 * 1000);
const joinLimiter = createRateLimiter(20, 60 * 1000);

export function registerPlayerEvents(io: AppServer, socket: AppSocket): void {
  // ── room:check-pin ─────────────────────────────────────────────────────────
  socket.on('room:check-pin', ({ pin }, cb) => {
    if (!checkPinLimiter.check(getSocketIp(socket))) {
      cb({ ok: false, error: 'Muitas tentativas. Aguarde um momento.', code: 'RATE_LIMITED' });
      return;
    }

    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
      cb({ ok: false, error: 'PIN inválido. Digite exatamente 6 números.', code: 'INVALID_PIN' });
      return;
    }

    const room = getRoom(pin);
    if (!room) {
      cb({ ok: false, error: 'Sala não encontrada. Verifique o PIN e tente novamente.', code: 'ROOM_NOT_FOUND' });
      return;
    }
    if (room.status === 'ENDED') {
      cb({ ok: false, error: 'Esta sala foi encerrada.', code: 'ROOM_ENDED' });
      return;
    }
    if (room.status === 'STARTED') {
      cb({ ok: false, error: 'A atividade já foi iniciada. Não é possível entrar agora.', code: 'ROOM_STARTED' });
      return;
    }

    const selected = getRoomSelectedQuiz(pin);
    cb({
      ok: true,
      pin,
      status: room.status,
      config: getRoomConfig(room),
      selectedQuiz: selected ? toQuizSummary(selected) : null,
      roster: getRoomRoster(pin),
    });
  });

  // ── player:join ────────────────────────────────────────────────────────────
  socket.on('player:join', ({ pin, sessionId, customName, studentId }, cb) => {
    // Validação básica do PIN
    if (typeof pin !== 'string' || !/^\d{6}$/.test(pin)) {
      cb({ ok: false, error: 'PIN inválido. Digite exatamente 6 números.', code: 'INVALID_PIN' });
      return;
    }

    // Rate limiting por IP (reconexões de sessão existente são isentas se o PIN for válido)
    if (!sessionId && !joinLimiter.check(getSocketIp(socket))) {
      cb({ ok: false, error: 'Muitas tentativas. Aguarde um momento.', code: 'RATE_LIMITED' });
      return;
    }

    // Se o socket já estava em outra sala diferente, sai da anterior para evitar eventos cruzados
    if (socket.data.participantPin && socket.data.participantPin !== pin) {
      const prevPin = socket.data.participantPin;
      const leftPrev = leaveRoom(prevPin, socket.id, socket.data.participantId);
      socket.leave(prevPin);
      if (leftPrev) {
        io.to(prevPin).emit('player:left', { id: leftPrev.participantId });
        broadcastParticipants(io, prevPin);
      }
    }

    const result = joinRoom(pin, socket.id, { sessionId, customName, studentId });

    if ('error' in result) {
      cb({ ok: false, error: result.error, code: result.code });
      return;
    }

    const { participant, isReconnect, status } = result;

    // Armazena dados no socket para uso futuro
    socket.data.participantId = participant.id;
    socket.data.participantPin = pin;

    // Entra na "socket room" do Socket.IO para receber broadcasts
    socket.join(pin);

    // Responde ao aluno com o status atual real da sala + eventual estado de Quiz ao Vivo (para reconexão!)
    const { socketId: _sid, ...participantPublic } = participant;
    const selected = getRoomSelectedQuiz(pin);
    const quizState = buildQuizPublicState(pin);
    const hasAnsweredCurrent = hasParticipantAnsweredCurrentQuestion(pin, participant.id);
    const playerFeedback =
      quizState && (quizState.phase === 'RESULT' || quizState.phase === 'LEADERBOARD' || quizState.phase === 'PODIUM')
        ? buildPlayerFeedback(pin, participant.id)
        : null;

    cb({
      ok: true,
      participant: participantPublic,
      pin,
      status,
      selectedQuiz: selected ? toQuizSummary(selected) : null,
      quizState,
      hasAnsweredCurrent,
      playerFeedback,
    });

    // Atualiza a lista do professor e notifica status reconectado
    broadcastParticipants(io, pin);
    if (isReconnect) {
      io.to(pin).emit('player:status', { id: participant.id, connected: true });
    }

    console.log(
      `[PlayerEvents] player:join → ${participant.nickname} na sala ${pin}${isReconnect ? ' (reconexão)' : ''}`
    );
  });

  // ── player:answer ──────────────────────────────────────────────────────────
  socket.on('player:answer', ({ optionId }, cb) => {
    // Usa exclusivamente a identidade vinculada ao socket (impede responder por outro aluno)
    const targetPin = socket.data.participantPin;
    const participantId = socket.data.participantId;

    if (!targetPin || !participantId) {
      cb?.({ ok: false, error: 'Sessão de participante inválida.' });
      return;
    }

    const res = submitPlayerAnswer(io, targetPin, participantId, optionId, socket.id);
    cb?.(res);
  });

  // ── player:leave ───────────────────────────────────────────────────────────
  socket.on('player:leave', (_payload, cb) => {
    const targetPin = socket.data.participantPin;

    if (!targetPin) {
      cb?.({ ok: true });
      return;
    }

    const removed = leaveRoom(targetPin, socket.id);
    socket.leave(targetPin);
    socket.data.participantId = undefined;
    socket.data.participantPin = undefined;

    if (removed) {
      io.to(removed.pin).emit('player:left', { id: removed.participantId });
      broadcastParticipants(io, removed.pin);
    }

    cb?.({ ok: true });
  });

  // ── Desconexão do aluno ────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const result = disconnectParticipant(socket.id);
    if (!result) return;

    const { pin, participantId } = result;

    // Notifica o host sobre a mudança de status
    broadcastParticipants(io, pin);
    io.to(pin).emit('player:status', { id: participantId, connected: false });

    console.log(`[PlayerEvents] disconnect → participante ${participantId} desconectado da sala ${pin}`);
  });
}

