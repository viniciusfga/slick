// ─────────────────────────────────────────────────────────────────────────────
// roomManager.ts — Gerenciador de salas em memória
// Nota: as salas são perdidas ao reiniciar o servidor.
// Estrutura preparada para futura migração para Redis.
// ─────────────────────────────────────────────────────────────────────────────

import { randomInt, randomUUID } from 'crypto';
import type { JoinMode, Participant, ParticipantPublic, Room, RoomConfig, RosterOption } from './roomTypes.js';
import { generateNickname } from './nicknameGenerator.js';
import { getStateSnapshot } from '../storage/stateStore.js';
import { safeEqual } from '../security.js';

// IDs de avatares disponíveis para alunos anônimos (animais + criaturas)
const PLAYER_AVATARS = [
  'a-0', 'a-1', 'a-2', 'a-3', 'a-4', 'a-5',
  'a-6', 'a-7', 'a-8', 'a-9', 'a-10', 'a-11',
  'c-0', 'c-1', 'c-2', 'c-3', 'c-4', 'c-5',
  'c-6', 'c-7', 'c-8', 'c-9', 'c-10', 'c-11',
];

const ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 horas
const MAX_PARTICIPANTS = 50;
const MAX_ACTIVE_ROOMS = 50;

/** Mapa principal: pin → Room */
const rooms = new Map<string, Room>();

/** Índice inverso: participantId → pin (para reconexão rápida) */
const participantIndex = new Map<string, string>();

// ─── Limpeza automática de salas expiradas ────────────────────────────────────

setInterval(() => {
  const now = Date.now();
  for (const [pin, room] of rooms) {
    if (room.expiresAt < now) {
      // Remove também do índice
      for (const p of room.participants) {
        participantIndex.delete(p.id);
      }
      rooms.delete(pin);
      console.log(`[RoomManager] Sala expirada removida: ${pin}`);
    }
  }
}, 10 * 60 * 1000); // executa a cada 10 minutos

// ─── Utilitários internos ─────────────────────────────────────────────────────

function generatePin(): string {
  return String(randomInt(100000, 1000000));
}

function randomAvatar(): string {
  return PLAYER_AVATARS[Math.floor(Math.random() * PLAYER_AVATARS.length)];
}

function toPublic(p: Participant): ParticipantPublic {
  const { socketId: _socketId, ...pub } = p;
  return pub;
}

// ─── API Pública ──────────────────────────────────────────────────────────────

type OpResult = { ok: true } | { ok: false; error: string };

/**
 * Cria uma nova sala e retorna o PIN gerado.
 * Garante unicidade do PIN entre salas ativas.
 */
export function createRoom(hostSocketId: string): Room {
  const activeCount = Array.from(rooms.values()).filter((r) => r.status !== 'ENDED').length;
  if (activeCount >= MAX_ACTIVE_ROOMS) {
    throw new Error('Limite máximo de salas simultâneas atingido.');
  }

  let pin = generatePin();
  let attempts = 0;

  while (rooms.has(pin) && rooms.get(pin)!.status !== 'ENDED') {
    pin = generatePin();
    if (++attempts > 20) throw new Error('Não foi possível gerar um PIN único. Tente novamente.');
  }

  const hostToken = randomUUID();

  const room: Room = {
    pin,
    hostSocketId,
    hostToken,
    status: 'WAITING',
    joinMode: 'random',
    classId: null,
    className: null,
    participants: [],
    createdAt: Date.now(),
    expiresAt: Date.now() + ROOM_TTL_MS,
  };

  rooms.set(pin, room);
  console.log(`[RoomManager] Sala criada: ${pin} (host: ${hostSocketId})`);
  return room;
}

export function getRoomConfig(room: Room): RoomConfig {
  return {
    joinMode: room.joinMode,
    classId: room.classId,
    className: room.className,
  };
}

export function configureRoom(
  pin: string,
  hostSocketId: string,
  hostToken: string | undefined,
  input: { joinMode: JoinMode; classId?: string | null }
): { ok: true; config: RoomConfig } | { ok: false; error: string } {
  const room = rooms.get(pin);
  if (!room) return { ok: false, error: 'Sala não encontrada.' };

  const isAuthorized = room.hostSocketId === hostSocketId || safeEqual(hostToken, room.hostToken);
  if (!isAuthorized) return { ok: false, error: 'Apenas o professor pode alterar a configuração da sala.' };
  if (room.status !== 'WAITING') return { ok: false, error: 'Não é possível alterar o modo de entrada após iniciar.' };

  const mode: JoinMode =
    input.joinMode === 'custom_name' || input.joinMode === 'class_list' ? input.joinMode : 'random';

  room.joinMode = mode;

  if (mode === 'class_list') {
    const { state } = getStateSnapshot();
    const chosen =
      (input.classId ? state.classes.find((c) => c.id === input.classId) : undefined) ??
      state.classes.find((c) => c.id === state.activeClassId) ??
      state.classes[0];

    if (!chosen) {
      return { ok: false, error: 'Nenhuma turma disponível para vincular.' };
    }
    room.classId = chosen.id;
    room.className = chosen.name;
  } else if (input.classId !== undefined) {
    if (input.classId) {
      const { state } = getStateSnapshot();
      const chosen = state.classes.find((c) => c.id === input.classId);
      room.classId = chosen?.id ?? null;
      room.className = chosen?.name ?? null;
    } else {
      room.classId = null;
      room.className = null;
    }
  }

  return { ok: true, config: getRoomConfig(room) };
}

export function getRoomRoster(pin: string): RosterOption[] {
  const room = rooms.get(pin);
  if (!room || room.joinMode !== 'class_list' || !room.classId) return [];

  const { state } = getStateSnapshot();
  const cls = state.classes.find((c) => c.id === room.classId);
  if (!cls) return [];

  const takenIds = new Set(
    room.participants.map((p) => p.linkedStudentId).filter((id): id is string => Boolean(id))
  );
  const takenNames = new Set(room.participants.map((p) => p.nickname.trim().toLowerCase()));

  return cls.students
    .filter((s) => !s.hidden)
    .map((s) => ({
      id: s.id,
      name: s.name,
      avatar: s.avatar,
      taken: takenIds.has(s.id) || takenNames.has(s.name.trim().toLowerCase()),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function validateCustomName(
  raw?: string
): { ok: true; name: string } | { ok: false; error: string; code: 'NAME_REQUIRED' | 'INVALID_NAME' } {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Digite seu nome para entrar na sala.', code: 'NAME_REQUIRED' };
  }
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (normalized.length < 2) {
    return { ok: false, error: 'Seu nome deve ter pelo menos 2 letras.', code: 'INVALID_NAME' };
  }
  if (normalized.length > 30) {
    return { ok: false, error: 'Use um nome com no máximo 30 caracteres.', code: 'INVALID_NAME' };
  }
  if (!/[a-zA-ZÀ-ÿ0-9]/.test(normalized)) {
    return { ok: false, error: 'O nome precisa conter letras ou números válidos.', code: 'INVALID_NAME' };
  }
  return { ok: true, name: normalized };
}

/**
 * Retorna a sala pelo PIN, ou undefined se não encontrada.
 */
export function getRoom(pin: string): Room | undefined {
  return rooms.get(pin);
}

/**
 * Adiciona um participante à sala.
 * Suporta reconexão via sessionId.
 */
export function joinRoom(
  pin: string,
  socketId: string,
  options?: { sessionId?: string; customName?: string; studentId?: string },
): { participant: Participant; isReconnect: boolean; status: Room['status'] } | { error: string; code: string } {
  const room = rooms.get(pin);
  const sessionId = options?.sessionId;

  if (!room) return { error: 'Sala não encontrada. Verifique o PIN e tente novamente.', code: 'ROOM_NOT_FOUND' };
  if (room.status === 'ENDED') return { error: 'Esta sala foi encerrada.', code: 'ROOM_ENDED' };

  // ── Tentativa de reconexão (permitida mesmo com sala STARTED ou lotada) ──
  if (sessionId) {
    const existing = room.participants.find(p => p.id === sessionId);
    if (existing) {
      // Impede sequestro de sessão de um aluno que já está conectado em outro socket
      if (existing.connected && existing.socketId !== socketId) {
        return { error: 'Esta sessão já está conectada em outro dispositivo.', code: 'SESSION_IN_USE' };
      }
      existing.socketId = socketId;
      existing.connected = true;
      participantIndex.set(existing.id, pin);
      console.log(`[RoomManager] Reconexão: ${existing.nickname} na sala ${pin} (status: ${room.status})`);
      return { participant: existing, isReconnect: true, status: room.status };
    }
  }

  // ── Validações apenas para novos participantes ──────────────────────────
  if (room.status === 'STARTED') {
    return { error: 'A atividade já foi iniciada. Não é possível entrar agora.', code: 'ROOM_STARTED' };
  }
  if (room.participants.length >= MAX_PARTICIPANTS) {
    return { error: 'A sala está lotada.', code: 'ROOM_FULL' };
  }

  // ── Identificação conforme a modalidade configurada pelo professor ───────
  let nickname = '';
  let avatar = randomAvatar();
  let linkedStudentId: string | undefined;

  const usedLower = new Set(room.participants.map(p => p.nickname.trim().toLowerCase()));

  if (room.joinMode === 'custom_name') {
    const check = validateCustomName(options?.customName);
    if (!check.ok) {
      return { error: check.error, code: check.code };
    }
    if (usedLower.has(check.name.toLowerCase())) {
      return {
        error: 'Este nome já está sendo usado nesta sala. Tente adicionar seu sobrenome.',
        code: 'NAME_TAKEN',
      };
    }
    nickname = check.name;
  } else if (room.joinMode === 'class_list') {
    const studentId = options?.studentId?.trim();
    if (!studentId) {
      return { error: 'Selecione seu nome na lista da turma.', code: 'STUDENT_REQUIRED' };
    }
    const roster = getRoomRoster(pin);
    const chosen = roster.find(r => r.id === studentId);
    if (!chosen) {
      return { error: 'Aluno não encontrado na lista desta turma.', code: 'STUDENT_NOT_FOUND' };
    }
    if (chosen.taken) {
      return { error: 'Este aluno já entrou na sala.', code: 'NAME_TAKEN' };
    }
    nickname = chosen.name;
    avatar = chosen.avatar;
    linkedStudentId = chosen.id;
  } else {
    const usedNicknames = new Set(room.participants.map(p => p.nickname));
    nickname = generateNickname(usedNicknames);
  }

  const id = randomUUID();

  const participant: Participant = {
    id,
    nickname,
    avatar,
    ...(linkedStudentId ? { linkedStudentId } : {}),
    socketId,
    connected: true,
    joinedAt: Date.now(),
  };

  room.participants.push(participant);
  participantIndex.set(id, pin);
  console.log(`[RoomManager] Novo participante (${room.joinMode}): ${nickname} na sala ${pin}`);
  return { participant, isReconnect: false, status: room.status };
}

/**
 * Remove explicitamente um participante que clicou em "Sair".
 */
export function leaveRoom(
  pin: string,
  socketId: string,
  _sessionId?: string,
): { pin: string; participantId: string; nickname: string } | null {
  const room = rooms.get(pin);
  if (!room) return null;

  // Apenas o próprio socket vinculado ao participante pode removê-lo
  const idx = room.participants.findIndex((p) => p.socketId === socketId);
  if (idx === -1) return null;

  const [removed] = room.participants.splice(idx, 1);
  participantIndex.delete(removed.id);
  console.log(`[RoomManager] Participante saiu voluntariamente: ${removed.nickname} da sala ${pin}`);
  return { pin, participantId: removed.id, nickname: removed.nickname };
}

/**
 * Marca um participante como desconectado (não remove da lista).
 * Retorna o PIN da sala e o ID do participante, ou null se não encontrado.
 */
export function disconnectParticipant(
  socketId: string,
): { pin: string; participantId: string } | null {
  for (const [pin, room] of rooms) {
    const participant = room.participants.find(p => p.socketId === socketId);
    if (participant) {
      // Só marca como desconectado se ainda pertence a este socketId (evita race condition em reconexão rápida)
      if (!participant.connected) return null;
      participant.connected = false;
      console.log(`[RoomManager] Desconectado: ${participant.nickname} da sala ${pin}`);
      return { pin, participantId: participant.id };
    }
  }
  return null;
}

/**
 * Remove o host de uma sala quando ele desconecta.
 * Retorna o PIN da sala afetada, ou null.
 */
export function getHostPin(socketId: string): string | null {
  for (const [pin, room] of rooms) {
    if (room.hostSocketId === socketId) return pin;
  }
  return null;
}

/**
 * Inicia a atividade de uma sala.
 */
export function startRoom(pin: string, hostSocketId: string, hostToken?: string): OpResult {
  const room = rooms.get(pin);
  if (!room) return { ok: false, error: 'Sala não encontrada.' };
  
  const isAuthorized = room.hostSocketId === hostSocketId || safeEqual(hostToken, room.hostToken);
  if (!isAuthorized) return { ok: false, error: 'Acesso negado. Apenas o professor pode iniciar a atividade.' };
  if (room.status !== 'WAITING') return { ok: false, error: 'A sala não está no estado de espera.' };
  if (room.participants.filter(p => p.connected).length === 0) return { ok: false, error: 'Nenhum participante conectado. Aguarde pelo menos um aluno entrar.' };

  room.status = 'STARTED';
  console.log(`[RoomManager] Sala iniciada: ${pin}`);
  return { ok: true };
}

/**
 * Encerra uma sala.
 */
export function endRoom(pin: string, hostSocketId: string, hostToken?: string): OpResult {
  const room = rooms.get(pin);
  if (!room) return { ok: false, error: 'Sala não encontrada.' };

  const isAuthorized = room.hostSocketId === hostSocketId || safeEqual(hostToken, room.hostToken);
  if (!isAuthorized) return { ok: false, error: 'Acesso negado.' };

  room.status = 'ENDED';
  // Limpa o índice de participantes
  for (const p of room.participants) {
    participantIndex.delete(p.id);
  }
  console.log(`[RoomManager] Sala encerrada: ${pin}`);
  return { ok: true };
}

/**
 * Reconecta o host à sala existente usando a credencial (hostToken).
 */
export function reconnectHost(
  pin: string,
  hostToken: string,
  newSocketId: string
): { ok: true; room: Room } | { ok: false; error: string } {
  const room = rooms.get(pin);
  if (!room) return { ok: false, error: 'Sala não encontrada ou já expirada.' };
  if (!safeEqual(hostToken, room.hostToken)) return { ok: false, error: 'Credencial de professor inválida.' };
  if (room.status === 'ENDED') return { ok: false, error: 'Esta sala já foi encerrada.' };

  room.hostSocketId = newSocketId;
  console.log(`[RoomManager] Host reconectado à sala ${pin} com socket ${newSocketId}`);
  return { ok: true, room };
}

/**
 * Retorna a lista pública de participantes de uma sala.
 */
export function getParticipants(pin: string): ParticipantPublic[] {
  const room = rooms.get(pin);
  if (!room) return [];
  return room.participants.map(toPublic);
}
