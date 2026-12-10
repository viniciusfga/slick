// ─────────────────────────────────────────────────────────────────────────────
// useQuizzes.ts — Hook de gestão de Questionários com persistência + sync
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../services/socket';
import type { SyncStatus } from '../store';
import { cloneQuiz, parseQuizImportJson, type Quiz } from '../types/quiz';

const CACHE_KEY = 'ranking-turma-quizzes-v1';

function loadCachedQuizzes(): Quiz[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Quiz[]) : [];
  } catch {
    return [];
  }
}

function saveCachedQuizzes(list: Quiz[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {}
}

export function useQuizzes(options?: { enableSync?: boolean }) {
  const enableSync = options?.enableSync ?? true;
  const [quizzes, setQuizzes] = useState<Quiz[]>(loadCachedQuizzes);
  const [loading, setLoading] = useState<boolean>(() => enableSync && getSocket().connected);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    enableSync ? (getSocket().connected ? 'connecting' : 'offline') : 'offline'
  );

  const quizzesRef = useRef(quizzes);
  const revisionRef = useRef(0);

  useEffect(() => {
    quizzesRef.current = quizzes;
  }, [quizzes]);

  const applyList = useCallback((list: Quiz[], revision?: number) => {
    if (typeof revision === 'number') {
      revisionRef.current = Math.max(revisionRef.current, revision);
    }
    quizzesRef.current = list;
    saveCachedQuizzes(list);
    setQuizzes(list);
    setLoading(false);
    setSyncStatus('synced');
  }, []);

  useEffect(() => {
    if (!enableSync) return;
    const socket = getSocket();

    const fetchFromServer = () => {
      setSyncStatus('connecting');
      socket.emit('quizzes:get', (res) => {
        if (res.ok) {
          applyList(res.quizzes, res.revision);
        } else {
          setLoading(false);
          setSyncStatus('offline');
        }
      });
    };

    const onConnect = () => fetchFromServer();
    const onDisconnect = () => {
      setLoading(false);
      setSyncStatus('offline');
    };
    const onUpdated = ({
      quizzes: next,
      revision,
      sourceSocketId,
    }: {
      quizzes: Quiz[];
      revision: number;
      sourceSocketId?: string;
    }) => {
      if (sourceSocketId && sourceSocketId === socket.id) return;
      if (revision <= revisionRef.current) return;
      applyList(next, revision);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('quizzes:updated', onUpdated);

    if (socket.connected) {
      fetchFromServer();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off('quizzes:updated', onUpdated);
    };
  }, [enableSync, applyList]);

  const saveQuiz = useCallback(
    (quiz: Quiz): Promise<{ ok: true; quiz: Quiz } | { ok: false; error: string }> => {
      const updatedQuiz: Quiz = { ...quiz, updatedAt: Date.now() };
      const idx = quizzesRef.current.findIndex((q) => q.id === updatedQuiz.id);
      const nextLocal = [...quizzesRef.current];
      if (idx >= 0) nextLocal[idx] = updatedQuiz;
      else nextLocal.unshift(updatedQuiz);

      quizzesRef.current = nextLocal;
      saveCachedQuizzes(nextLocal);
      setQuizzes(nextLocal);

      const socket = getSocket();
      if (!enableSync || !socket.connected) {
        setSyncStatus('offline');
        return Promise.resolve({ ok: true, quiz: updatedQuiz });
      }

      setSyncStatus('syncing');
      return new Promise((resolve) => {
        socket.emit('quizzes:save', { quiz: updatedQuiz }, (res) => {
          if (res.ok) {
            applyList(res.quizzes, res.revision);
            resolve({ ok: true, quiz: res.quiz });
          } else {
            setSyncStatus('offline');
            resolve({ ok: false, error: res.error });
          }
        });
      });
    },
    [enableSync, applyList]
  );

  const deleteQuiz = useCallback(
    (id: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      const nextLocal = quizzesRef.current.filter((q) => q.id !== id);
      quizzesRef.current = nextLocal;
      saveCachedQuizzes(nextLocal);
      setQuizzes(nextLocal);

      const socket = getSocket();
      if (!enableSync || !socket.connected) {
        setSyncStatus('offline');
        return Promise.resolve({ ok: true });
      }

      setSyncStatus('syncing');
      return new Promise((resolve) => {
        socket.emit('quizzes:delete', { id }, (res) => {
          if (res.ok) {
            applyList(res.quizzes, res.revision);
            resolve({ ok: true });
          } else {
            setSyncStatus('offline');
            resolve({ ok: false, error: res.error });
          }
        });
      });
    },
    [enableSync, applyList]
  );

  const duplicateQuiz = useCallback(
    async (id: string): Promise<Quiz | null> => {
      const source = quizzesRef.current.find((q) => q.id === id);
      if (!source) return null;
      const copy = cloneQuiz(source);
      const res = await saveQuiz(copy);
      return res.ok ? res.quiz : null;
    },
    [saveQuiz]
  );

  const importQuizzesJson = useCallback(
    async (rawJson: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> => {
      const parsed = parseQuizImportJson(rawJson);
      if (!parsed.ok) return parsed;

      const socket = getSocket();
      if (enableSync && socket.connected) {
        setSyncStatus('syncing');
        return new Promise((resolve) => {
          socket.emit('quizzes:import', { quizzes: parsed.quizzes }, (res) => {
            if (res.ok) {
              applyList(res.quizzes, res.revision);
              resolve({ ok: true, count: res.importedCount });
            } else {
              setSyncStatus('offline');
              resolve({ ok: false, error: res.error });
            }
          });
        });
      }

      // Fallback offline: adiciona localmente
      const valid = parsed.quizzes.filter(
        (q): q is Quiz => Boolean(q && typeof q === 'object' && typeof (q as Quiz).title === 'string')
      );
      if (valid.length === 0) {
        return { ok: false, error: 'Nenhum questionário válido encontrado.' };
      }
      const cloned = valid.map((q) => cloneQuiz(q));
      const nextLocal = [...cloned, ...quizzesRef.current];
      quizzesRef.current = nextLocal;
      saveCachedQuizzes(nextLocal);
      setQuizzes(nextLocal);
      setSyncStatus('offline');
      return { ok: true, count: cloned.length };
    },
    [enableSync, applyList]
  );

  const exportQuizzesJson = useCallback((subset?: Quiz[]): string => {
    const list = subset ?? quizzesRef.current;
    return JSON.stringify(
      {
        app: 'ranking-turma-quizzes',
        version: 1,
        exportedAt: new Date().toISOString(),
        quizzes: list,
      },
      null,
      2
    );
  }, []);

  return {
    quizzes,
    loading,
    syncStatus,
    saveQuiz,
    deleteQuiz,
    duplicateQuiz,
    importQuizzesJson,
    exportQuizzesJson,
  };
}

export type QuizStore = ReturnType<typeof useQuizzes>;
