// ─────────────────────────────────────────────────────────────────────────────
// useHostSocket.ts — Hook para o Professor (Host) gerenciar a Sala ao Vivo
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState, useCallback, useRef } from 'react';
import { getSocket, type TypedSocket } from '../services/socket';
import type { JoinMode, Participant, QuizPublicState, QuizSummary, RoomConfig, RoomStatus } from '../types/lobby';

const HOST_SESSION_KEY = 'ranking_lobby_host';
const ACK_TIMEOUT_MS = 8000;
const INITIAL_CONNECT_TIMEOUT_MS = 6000;

interface HostSession {
  pin: string;
  hostToken: string;
}

function readSavedHostSession(): HostSession | null {
  try {
    const raw = sessionStorage.getItem(HOST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<HostSession>;
    if (parsed.pin && parsed.hostToken) {
      return { pin: parsed.pin, hostToken: parsed.hostToken };
    }
  } catch {}
  return null;
}

function saveHostSession(session: HostSession) {
  try {
    sessionStorage.setItem(HOST_SESSION_KEY, JSON.stringify(session));
  } catch {}
}

function clearHostSession() {
  try {
    sessionStorage.removeItem(HOST_SESSION_KEY);
  } catch {}
}

export function useHostSocket() {
  const socketRef = useRef<TypedSocket | null>(null);
  const sessionRef = useRef<HostSession | null>(readSavedHostSession());
  const hasActiveRoomRef = useRef(false);
  const inFlightRef = useRef(false);
  const connectTimeoutRef = useRef<number | null>(null);

  const [connected, setConnected] = useState(() => getSocket().connected);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [roomStatus, setRoomStatus] = useState<RoomStatus>('WAITING');
  const [roomConfig, setRoomConfig] = useState<RoomConfig>({
    joinMode: 'random',
    classId: null,
    className: null,
  });
  const [selectedQuiz, setSelectedQuiz] = useState<QuizSummary | null>(null);
  const [quizState, setQuizState] = useState<QuizPublicState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const createNewRoom = useCallback((socket: TypedSocket) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      inFlightRef.current = false;
      setLoading(false);
      setError('O servidor demorou para responder. Verifique se o backend está ativo e tente novamente.');
    }, ACK_TIMEOUT_MS);

    socket.emit('room:create', (res) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      inFlightRef.current = false;
      setLoading(false);

      if (res.ok) {
        const nextSession: HostSession = { pin: res.pin, hostToken: res.hostToken };
        sessionRef.current = nextSession;
        hasActiveRoomRef.current = true;
        saveHostSession(nextSession);

        setPin(res.pin);
        setHostToken(res.hostToken);
        setParticipants([]);
        setRoomStatus('WAITING');
        setRoomConfig({ joinMode: 'random', classId: null, className: null });
        setSelectedQuiz(null);
        setQuizState(null);
        setError(null);
        console.log('[HostSocket] Nova sala criada:', res.pin);
      } else {
        setError(res.error || 'Erro ao criar sala.');
      }
    });
  }, []);

  const syncOrCreateRoom = useCallback(
    (socket: TypedSocket) => {
      if (inFlightRef.current) return;

      const saved = sessionRef.current ?? readSavedHostSession();
      if (saved?.pin && saved?.hostToken) {
        inFlightRef.current = true;

        let settled = false;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          inFlightRef.current = false;
          setLoading(false);
          setError('Tempo esgotado ao reconectar à sala. Tente novamente.');
        }, ACK_TIMEOUT_MS);

        socket.emit('room:host-reconnect', { pin: saved.pin, hostToken: saved.hostToken }, (res) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          inFlightRef.current = false;

          if (res.ok) {
            sessionRef.current = saved;
            hasActiveRoomRef.current = true;
            setPin(res.pin);
            setHostToken(saved.hostToken);
            setParticipants(res.participants);
            setRoomStatus(res.status);
            setRoomConfig(res.config ?? { joinMode: 'random', classId: null, className: null });
            setSelectedQuiz(res.selectedQuiz ?? null);
            if (res.quizState) {
              setClockOffsetMs(res.quizState.serverNow - Date.now());
              setQuizState(res.quizState);
            } else {
              setQuizState(null);
            }
            setError(null);
            setLoading(false);
            console.log('[HostSocket] Reconectado como Host na sala:', res.pin);
          } else {
            clearHostSession();
            sessionRef.current = null;

            if (hasActiveRoomRef.current) {
              // Já existia sala visível na tela e ela expirou/reiniciou durante desconexão
              hasActiveRoomRef.current = false;
              setRoomStatus('ENDED');
              setLoading(false);
              setError('A sala anterior expirou durante a desconexão. Clique em "Criar Nova Sala" para continuar.');
            } else {
              // Sessão antiga no sessionStorage (ex: servidor reiniciou): cria nova sala automaticamente
              createNewRoom(socket);
            }
          }
        });
      } else {
        createNewRoom(socket);
      }
    },
    [createNewRoom]
  );

  // Inicializa socket e listeners (re-sincroniza automaticamente a cada reconexão)
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (!socket.connected) {
      connectTimeoutRef.current = window.setTimeout(() => {
        if (!socket.connected && !hasActiveRoomRef.current) {
          setLoading(false);
          setError('Não foi possível conectar ao servidor do Lobby. Verifique se o backend está rodando.');
        }
      }, INITIAL_CONNECT_TIMEOUT_MS);
    }

    const onConnect = () => {
      if (connectTimeoutRef.current !== null) {
        window.clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      setConnected(true);
      syncOrCreateRoom(socket);
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onConnectError = () => {
      setConnected(false);
      if (!hasActiveRoomRef.current) {
        setError('Tentando conectar ao servidor do Lobby...');
      }
    };

    const onParticipants = (list: Participant[]) => {
      setParticipants(list);
    };

    const onRoomStarted = () => {
      setRoomStatus('STARTED');
    };

    const onRoomEnded = () => {
      setRoomStatus('ENDED');
      setQuizState(null);
      setSelectedQuiz(null);
      hasActiveRoomRef.current = false;
      sessionRef.current = null;
      clearHostSession();
    };

    const onQuizSelected = ({ quiz }: { quiz: QuizSummary | null }) => {
      setSelectedQuiz(quiz);
    };

    const onConfigUpdated = ({ config }: { config: RoomConfig }) => {
      setRoomConfig(config);
    };

    const onQuizState = (nextState: QuizPublicState) => {
      setClockOffsetMs(nextState.serverNow - Date.now());
      setQuizState(nextState);
    };

    const onAnswerCount = ({ answeredCount, totalConnected }: { answeredCount: number; totalConnected: number }) => {
      setQuizState((prev) => (prev ? { ...prev, answeredCount, totalConnected } : prev));
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('room:participants', onParticipants);
    socket.on('room:started', onRoomStarted);
    socket.on('room:ended', onRoomEnded);
    socket.on('room:quiz-selected', onQuizSelected);
    socket.on('room:config-updated', onConfigUpdated);
    socket.on('quiz:state', onQuizState);
    socket.on('quiz:answer-count', onAnswerCount);

    if (socket.connected) {
      syncOrCreateRoom(socket);
    }

    return () => {
      if (connectTimeoutRef.current !== null) {
        window.clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('room:participants', onParticipants);
      socket.off('room:started', onRoomStarted);
      socket.off('room:ended', onRoomEnded);
      socket.off('room:quiz-selected', onQuizSelected);
      socket.off('room:config-updated', onConfigUpdated);
      socket.off('quiz:state', onQuizState);
      socket.off('quiz:answer-count', onAnswerCount);
    };
  }, [syncOrCreateRoom]);

  const start = useCallback(() => {
    if (!pin) return;
    const socket = socketRef.current || getSocket();
    if (!socket.connected) {
      setError('Sem conexão com o servidor. Aguarde reconectar para iniciar.');
      return;
    }

    setError(null);
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      setError('Tempo esgotado ao iniciar a atividade. Tente novamente.');
    }, ACK_TIMEOUT_MS);

    socket.emit('room:start', { pin, hostToken: hostToken || undefined }, (res) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);

      if (res.ok) {
        setRoomStatus('STARTED');
      } else {
        setError(res.error || 'Não foi possível iniciar a atividade.');
      }
    });
  }, [pin, hostToken]);

  const configureRoom = useCallback(
    (joinMode: JoinMode, classId?: string | null) => {
      if (!pin) return;
      const socket = socketRef.current || getSocket();
      if (!socket.connected) return;
      setError(null);
      socket.emit('room:configure', { pin, hostToken: hostToken || undefined, joinMode, classId }, (res) => {
        if (res.ok) {
          setRoomConfig(res.config);
        } else {
          setError(res.error || 'Não foi possível atualizar a configuração da sala.');
        }
      });
    },
    [pin, hostToken]
  );

  const selectQuiz = useCallback(
    (quizId: string | null) => {
      if (!pin) return;
      const socket = socketRef.current || getSocket();
      if (!socket.connected) return;
      setError(null);
      socket.emit('room:select-quiz', { pin, hostToken: hostToken || undefined, quizId }, (res) => {
        if (res.ok) {
          setSelectedQuiz(res.quiz);
        } else {
          setError(res.error || 'Não foi possível selecionar o questionário.');
        }
      });
    },
    [pin, hostToken]
  );

  const nextQuizPhase = useCallback(() => {
    if (!pin) return;
    const socket = socketRef.current || getSocket();
    if (!socket.connected) {
      setError('Sem conexão com o servidor.');
      return;
    }
    setError(null);
    socket.emit('quiz:next', { pin, hostToken: hostToken || undefined }, (res) => {
      if (!res.ok) {
        setError(res.error || 'Não foi possível avançar.');
      }
    });
  }, [pin, hostToken]);

  const end = useCallback(() => {
    const activePin = pin || sessionRef.current?.pin;
    const activeToken = hostToken || sessionRef.current?.hostToken;
    const socket = socketRef.current || getSocket();

    hasActiveRoomRef.current = false;
    sessionRef.current = null;
    clearHostSession();
    setRoomStatus('ENDED');
    setQuizState(null);
    setSelectedQuiz(null);

    if (activePin && socket.connected) {
      socket.emit('room:end', { pin: activePin, hostToken: activeToken || undefined }, (res) => {
        if (!res.ok) {
          console.warn('[HostSocket] Aviso ao encerrar sala:', res.error);
        }
      });
    }
  }, [pin, hostToken]);

  const retry = useCallback(() => {
    const socket = socketRef.current || getSocket();
    inFlightRef.current = false;
    setError(null);

    if (!socket.connected) {
      setLoading(true);
      socket.connect();
      return;
    }

    if (roomStatus === 'ENDED' || !sessionRef.current) {
      clearHostSession();
      sessionRef.current = null;
      createNewRoom(socket);
    } else {
      syncOrCreateRoom(socket);
    }
  }, [roomStatus, createNewRoom, syncOrCreateRoom]);

  return {
    connected,
    loading,
    error,
    pin,
    participants,
    roomStatus,
    roomConfig,
    selectedQuiz,
    quizState,
    clockOffsetMs,
    configureRoom,
    selectQuiz,
    nextQuizPhase,
    start,
    end,
    retry,
  };
}
