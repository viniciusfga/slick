// ─────────────────────────────────────────────────────────────────────────────
// useLobbySocket.ts — Hook para participantes (alunos) no Lobby
// Gerencia conexão, reconexão automática em quedas de rede e saída limpa
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState, useCallback, useRef } from 'react';
import { getSocket, type TypedSocket } from '../services/socket';
import type {
  Participant,
  PlayerQuestionFeedback,
  QuizPublicState,
  QuizSummary,
  RoomConfig,
  RoomStatus,
  RosterOption,
} from '../types/lobby';

const SESSION_KEY = 'ranking_lobby_player';
const ACK_TIMEOUT_MS = 8000;

interface SavedSession {
  sessionId: string;
  pin: string;
  nickname: string;
  avatar: string;
}

function readSavedSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (parsed.sessionId && parsed.pin) {
      return {
        sessionId: parsed.sessionId,
        pin: parsed.pin,
        nickname: parsed.nickname || '',
        avatar: parsed.avatar || 'a-0',
      };
    }
  } catch {}
  return null;
}

function writeSavedSession(data: SavedSession) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('[LobbySocket] Falha ao salvar sessionStorage:', e);
  }
}

function clearSavedSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

export function useLobbySocket() {
  const socketRef = useRef<TypedSocket | null>(null);
  const sessionRef = useRef<SavedSession | null>(readSavedSession());
  const hasJoinedRef = useRef(false);
  const rejoiningRef = useRef(false);
  const initialRestoreTimeoutRef = useRef<number | null>(null);

  const [connected, setConnected] = useState(() => getSocket().connected);
  const [loading, setLoading] = useState(() => Boolean(readSavedSession()));
  const [error, setError] = useState<string | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [currentPin, setCurrentPin] = useState<string | null>(() => readSavedSession()?.pin ?? null);
  const [roomStatus, setRoomStatus] = useState<'IDLE' | RoomStatus>('IDLE');
  const [selectedQuiz, setSelectedQuiz] = useState<QuizSummary | null>(null);
  const [quizState, setQuizState] = useState<QuizPublicState | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [answeredQuestionIdx, setAnsweredQuestionIdx] = useState<number | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [playerFeedback, setPlayerFeedback] = useState<PlayerQuestionFeedback | null>(null);

  const restoreSession = useCallback((socket: TypedSocket, saved: SavedSession) => {
    if (rejoiningRef.current) return;
    rejoiningRef.current = true;

    const isInitialRestore = !hasJoinedRef.current;

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      rejoiningRef.current = false;
      if (isInitialRestore) {
        setLoading(false);
      }
    }, ACK_TIMEOUT_MS);

    socket.emit('player:join', { pin: saved.pin, sessionId: saved.sessionId }, (res) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      rejoiningRef.current = false;
      if (isInitialRestore) {
        setLoading(false);
      }

      if (res.ok) {
        hasJoinedRef.current = true;
        const updated: SavedSession = {
          sessionId: res.participant.id,
          pin: res.pin,
          nickname: res.participant.nickname,
          avatar: res.participant.avatar,
        };
        sessionRef.current = updated;
        writeSavedSession(updated);

        setParticipant(res.participant);
        setCurrentPin(res.pin);
        setRoomStatus(res.status);
        setSelectedQuiz(res.selectedQuiz ?? null);
        if (res.quizState) {
          setClockOffsetMs(res.quizState.serverNow - Date.now());
          setQuizState(res.quizState);
          setAnsweredQuestionIdx(res.hasAnsweredCurrent ? res.quizState.questionIndex : null);
          setPlayerFeedback(res.playerFeedback ?? null);
        } else {
          setQuizState(null);
          setAnsweredQuestionIdx(null);
          setPlayerFeedback(null);
        }
        setError(null);
      } else {
        clearSavedSession();
        sessionRef.current = null;

        if (!isInitialRestore) {
          // O aluno já estava na tela do lobby e a sala terminou enquanto esteve offline
          setRoomStatus('ENDED');
        } else {
          setCurrentPin(null);
          console.log('[LobbySocket] Sessão anterior não restaurada:', res.error);
        }
      }
    });
  }, []);

  // Inicializa socket e listeners (re-entra na sala a cada reconexão do Socket.IO)
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (!socket.connected && sessionRef.current) {
      initialRestoreTimeoutRef.current = window.setTimeout(() => {
        if (!socket.connected && !hasJoinedRef.current) {
          setLoading(false);
        }
      }, 6000);
    }

    const onConnect = () => {
      if (initialRestoreTimeoutRef.current !== null) {
        window.clearTimeout(initialRestoreTimeoutRef.current);
        initialRestoreTimeoutRef.current = null;
      }
      setConnected(true);
      const saved = sessionRef.current ?? readSavedSession();
      if (saved) {
        restoreSession(socket, saved);
      }
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onStarted = () => {
      console.log('[LobbySocket] Atividade iniciada!');
      setRoomStatus('STARTED');
    };

    const onEnded = () => {
      console.log('[LobbySocket] Sala encerrada!');
      setRoomStatus('ENDED');
      setQuizState(null);
      setSelectedQuiz(null);
      setPlayerFeedback(null);
      setAnsweredQuestionIdx(null);
      setSelectedOptionId(null);
      sessionRef.current = null;
      clearSavedSession();
    };

    const onQuizSelected = ({ quiz }: { quiz: QuizSummary | null }) => {
      setSelectedQuiz(quiz);
    };

    const onQuizState = (nextState: QuizPublicState) => {
      setClockOffsetMs(nextState.serverNow - Date.now());
      setQuizState((prev) => {
        if (!prev || prev.questionIndex !== nextState.questionIndex || nextState.phase === 'INTRO') {
          setAnsweredQuestionIdx(null);
          setSelectedOptionId(null);
          setSubmittingAnswer(false);
          if (nextState.phase === 'INTRO') {
            setPlayerFeedback(null);
          }
        }
        return nextState;
      });
    };

    const onPlayerFeedback = (fb: PlayerQuestionFeedback) => {
      setPlayerFeedback(fb);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:started', onStarted);
    socket.on('room:ended', onEnded);
    socket.on('room:quiz-selected', onQuizSelected);
    socket.on('quiz:state', onQuizState);
    socket.on('quiz:player-feedback', onPlayerFeedback);

    if (socket.connected) {
      const saved = sessionRef.current ?? readSavedSession();
      if (saved) {
        restoreSession(socket, saved);
      }
    }

    return () => {
      if (initialRestoreTimeoutRef.current !== null) {
        window.clearTimeout(initialRestoreTimeoutRef.current);
        initialRestoreTimeoutRef.current = null;
      }
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:started', onStarted);
      socket.off('room:ended', onEnded);
      socket.off('room:quiz-selected', onQuizSelected);
      socket.off('quiz:state', onQuizState);
      socket.off('quiz:player-feedback', onPlayerFeedback);
    };
  }, [restoreSession]);

  const checkPin = useCallback(
    (
      pinToCheck: string
    ): Promise<
      | { ok: true; pin: string; config: RoomConfig; selectedQuiz: QuizSummary | null; roster: RosterOption[] }
      | { ok: false; error: string }
    > => {
      const socket = socketRef.current || getSocket();
      const cleanPin = pinToCheck.trim();

      if (!/^\d{6}$/.test(cleanPin)) {
        const msg = 'O PIN deve conter exatamente 6 números.';
        setError(msg);
        return Promise.resolve({ ok: false, error: msg });
      }

      if (!socket.connected) {
        const msg = 'Sem conexão com o servidor. Verifique o Wi-Fi e tente novamente.';
        setError(msg);
        socket.connect();
        return Promise.resolve({ ok: false, error: msg });
      }

      setLoading(true);
      setError(null);

      return new Promise((resolve) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          setLoading(false);
          const msg = 'O servidor demorou para responder. Verifique a rede e tente novamente.';
          setError(msg);
          resolve({ ok: false, error: msg });
        }, ACK_TIMEOUT_MS);

        socket.emit('room:check-pin', { pin: cleanPin }, (res) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          setLoading(false);
          if (res.ok) {
            resolve({
              ok: true,
              pin: res.pin,
              config: res.config,
              selectedQuiz: res.selectedQuiz,
              roster: res.roster,
            });
          } else {
            const msg = res.error || 'Sala não encontrada.';
            setError(msg);
            resolve({ ok: false, error: msg });
          }
        });
      });
    },
    []
  );

  const join = useCallback((pinToJoin: string, identity?: { customName?: string; studentId?: string }) => {
    const socket = socketRef.current || getSocket();
    const cleanPin = pinToJoin.trim();

    if (!/^\d{6}$/.test(cleanPin)) {
      setError('O PIN deve conter exatamente 6 números.');
      return;
    }

    if (!socket.connected) {
      setError('Sem conexão com o servidor. Verifique o Wi-Fi e tente novamente.');
      socket.connect();
      return;
    }

    setLoading(true);
    setError(null);

    // Recupera sessionId salvo se for o mesmo PIN
    const saved = sessionRef.current ?? readSavedSession();
    const existingSessionId = saved?.pin === cleanPin ? saved.sessionId : undefined;

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      setLoading(false);
      setError('O servidor demorou para responder. Verifique a rede e tente novamente.');
    }, ACK_TIMEOUT_MS);

    socket.emit(
      'player:join',
      {
        pin: cleanPin,
        sessionId: existingSessionId,
        customName: identity?.customName,
        studentId: identity?.studentId,
      },
      (res) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        setLoading(false);

        if (res.ok) {
          hasJoinedRef.current = true;
          const sessionData: SavedSession = {
            sessionId: res.participant.id,
            pin: cleanPin,
            nickname: res.participant.nickname,
            avatar: res.participant.avatar,
          };
          sessionRef.current = sessionData;
          writeSavedSession(sessionData);

          setParticipant(res.participant);
          setCurrentPin(cleanPin);
          setRoomStatus(res.status);
          setSelectedQuiz(res.selectedQuiz ?? null);
          if (res.quizState) {
            setClockOffsetMs(res.quizState.serverNow - Date.now());
            setQuizState(res.quizState);
            setAnsweredQuestionIdx(res.hasAnsweredCurrent ? res.quizState.questionIndex : null);
            setPlayerFeedback(res.playerFeedback ?? null);
          } else {
            setQuizState(null);
            setAnsweredQuestionIdx(null);
            setPlayerFeedback(null);
          }
          setError(null);
        } else {
          setError(res.error || 'Não foi possível entrar na sala.');
        }
      }
    );
  }, []);

  const submitAnswer = useCallback(
    (optionId: string) => {
      const socket = socketRef.current || getSocket();
      const active = sessionRef.current ?? readSavedSession();
      if (!active || !quizState || quizState.phase !== 'ACTIVE') return;
      if (answeredQuestionIdx === quizState.questionIndex || submittingAnswer) return;

      setSubmittingAnswer(true);
      setSelectedOptionId(optionId);
      setError(null);

      socket.emit('player:answer', { pin: active.pin, sessionId: active.sessionId, optionId }, (res) => {
        setSubmittingAnswer(false);
        if (res.ok) {
          setAnsweredQuestionIdx(quizState.questionIndex);
        } else {
          setSelectedOptionId(null);
          setError(res.error || 'Não foi possível enviar sua resposta.');
        }
      });
    },
    [quizState, answeredQuestionIdx, submittingAnswer]
  );

  const leave = useCallback(() => {
    const socket = socketRef.current || getSocket();
    const active = sessionRef.current ?? readSavedSession();

    if (active && socket.connected) {
      socket.emit('player:leave', { pin: active.pin, sessionId: active.sessionId });
    }

    hasJoinedRef.current = false;
    sessionRef.current = null;
    clearSavedSession();
    setParticipant(null);
    setCurrentPin(null);
    setRoomStatus('IDLE');
    setSelectedQuiz(null);
    setQuizState(null);
    setPlayerFeedback(null);
    setAnsweredQuestionIdx(null);
    setSelectedOptionId(null);
    setError(null);
  }, []);

  const hasAnsweredCurrent =
    quizState !== null && answeredQuestionIdx === quizState.questionIndex;

  return {
    connected,
    loading,
    error,
    participant,
    currentPin,
    roomStatus,
    selectedQuiz,
    quizState,
    clockOffsetMs,
    hasAnsweredCurrent,
    selectedOptionId,
    submittingAnswer,
    playerFeedback,
    submitAnswer,
    checkPin,
    join,
    leave,
  };
}
