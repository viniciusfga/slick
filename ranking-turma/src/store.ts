import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AVATARS } from './avatars';
import { getSocket } from './services/socket';
import type { PersistedAppState } from './types/lobby';

export type SyncStatus = 'connecting' | 'synced' | 'syncing' | 'offline';

export type Student = {
  id: string;
  name: string;
  avatar: string;
  score: number;
  hidden?: boolean;
};

export type State = {
  className: string;
  students: Student[];
};

export type ClassRoom = {
  id: string;
  name: string;
  color: string;
  icon: string;
  students: Student[];
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
};

export type AppState = {
  version: 2;
  activeClassId: string;
  classes: ClassRoom[];
};

export interface BackupPayload {
  app: 'ranking-turma';
  version: 2;
  exportedAt: string;
  activeClassId: string;
  classes: ClassRoom[];
}

export const CLASS_COLORS = [
  { id: 'purple', value: '#46178f', label: 'Roxo Arcade' },
  { id: 'blue', value: '#1368ce', label: 'Azul Royal' },
  { id: 'green', value: '#26890c', label: 'Verde Esmeralda' },
  { id: 'amber', value: '#d89e00', label: 'Dourado' },
  { id: 'red', value: '#e21b3c', label: 'Vermelho' },
  { id: 'teal', value: '#0aa5a5', label: 'Turquesa' },
  { id: 'orange', value: '#e85d04', label: 'Laranja' },
  { id: 'pink', value: '#c9184a', label: 'Magenta' },
] as const;

export const CLASS_ICONS = ['🏆', '📚', '🚀', '🧪', '🎨', '⚡', '🌎', '💻', '🎵', '⚽', '🧠', '🌟'] as const;

const KEY_V1 = 'ranking-turma-v1';
const KEY_V2 = 'ranking-turma-v2';

export const uid = () => `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 8)}`;

function demoStudents(): Student[] {
  return [
    ['Mariah', 2410, 'f-1'],
    ['Joaquim', 3750, 'm-2'],
    ['Kaique', 3610, 'm-5'],
    ['Hiago', 6050, 'a-3'],
    ['Katielly', 1460, 'f-4'],
    ['Cleibe', 7540, 'c-0'],
    ['Marki', 6860, 'r-1'],
    ['Vini', 1698, 'a-0'],
  ].map(([name, score, avatar]) => ({ id: uid(), name, score, avatar }) as Student);
}

export function createInitialAppState(): AppState {
  const now = Date.now();
  const id = uid();
  return {
    version: 2,
    activeClassId: id,
    classes: [
      {
        id,
        name: 'Ranking da Turma',
        color: CLASS_COLORS[0].value,
        icon: CLASS_ICONS[0],
        students: demoStudents(),
        archived: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

function sanitizeStudent(raw: unknown): Student | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;
  const score = typeof obj.score === 'number' && Number.isFinite(obj.score) ? Math.max(0, Math.round(obj.score)) : 0;
  const avatar = typeof obj.avatar === 'string' && obj.avatar.trim() ? obj.avatar : AVATARS[0].id;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id : uid();
  return {
    id,
    name,
    avatar,
    score,
    ...(obj.hidden ? { hidden: true } : {}),
  };
}

function sanitizeClassRoom(raw: unknown, fallbackIndex = 0): ClassRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : `Turma ${fallbackIndex + 1}`;
  const rawStudents = Array.isArray(obj.students) ? obj.students : [];
  const students = rawStudents.map(sanitizeStudent).filter((s): s is Student => s !== null);
  const now = Date.now();

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : uid(),
    name,
    color:
      typeof obj.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(obj.color)
        ? obj.color
        : CLASS_COLORS[fallbackIndex % CLASS_COLORS.length].value,
    icon: typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon : CLASS_ICONS[fallbackIndex % CLASS_ICONS.length],
    students,
    archived: Boolean(obj.archived),
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : now,
  };
}

function normalizeAppState(candidate: AppState): AppState {
  if (!candidate.classes.length) {
    return createInitialAppState();
  }
  const hasActive = candidate.classes.some((c) => c.id === candidate.activeClassId);
  const firstVisible = candidate.classes.find((c) => !c.archived) ?? candidate.classes[0];
  return {
    version: 2,
    activeClassId: hasActive ? candidate.activeClassId : firstVisible.id,
    classes: candidate.classes,
  };
}

export function migrateV1ToV2(v1Raw: unknown): AppState | null {
  if (!v1Raw || typeof v1Raw !== 'object') return null;
  const obj = v1Raw as Record<string, unknown>;
  if (!Array.isArray(obj.students)) return null;

  const now = Date.now();
  const id = uid();
  const students = obj.students.map(sanitizeStudent).filter((s): s is Student => s !== null);
  const className = typeof obj.className === 'string' && obj.className.trim() ? obj.className.trim() : 'Ranking da Turma';

  return {
    version: 2,
    activeClassId: id,
    classes: [
      {
        id,
        name: className,
        color: CLASS_COLORS[0].value,
        icon: CLASS_ICONS[0],
        students,
        archived: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

export function parseBackupJson(rawJson: string): { ok: true; classes: ClassRoom[]; activeClassId?: string } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Formato de backup inválido.' };
  }

  const obj = parsed as Record<string, unknown>;

  // Suporta formato v2 (BackupPayload ou AppState)
  if (Array.isArray(obj.classes)) {
    const classes = obj.classes
      .map((c, idx) => sanitizeClassRoom(c, idx))
      .filter((c): c is ClassRoom => c !== null);

    if (classes.length === 0) {
      return { ok: false, error: 'Nenhuma turma válida encontrada no arquivo de backup.' };
    }

    return {
      ok: true,
      classes,
      activeClassId: typeof obj.activeClassId === 'string' ? obj.activeClassId : undefined,
    };
  }

  // Suporta formato legado v1 ({ className, students })
  const migrated = migrateV1ToV2(parsed);
  if (migrated) {
    return { ok: true, classes: migrated.classes, activeClassId: migrated.activeClassId };
  }

  return { ok: false, error: 'Arquivo não reconhecido como backup do Ranking da Turma.' };
}

/**
 * Calcula posições respeitando empates (ex: 1º, 1º, 3º).
 * Alunos ocultos recebem `null`.
 */
export function computeRankedPositions(students: Student[]): Array<{ student: Student; pos: number | null }> {
  const sorted = [...students].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pt-BR'));
  let visibleIdx = 0;
  let lastScore: number | null = null;
  let lastPos = 0;

  return sorted.map((student) => {
    if (student.hidden) {
      return { student, pos: null };
    }
    visibleIdx += 1;
    if (lastScore === null || student.score !== lastScore) {
      lastPos = visibleIdx;
      lastScore = student.score;
    }
    return { student, pos: lastPos };
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[;"\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildClassCsv(cls: ClassRoom): string {
  const ranked = computeRankedPositions(cls.students);
  const header = ['Posição', 'Aluno', 'Pontuação', 'Status'].join(';');
  const rows = ranked.map(({ student, pos }) =>
    [
      pos !== null ? `${pos}º` : 'Oculto',
      escapeCsvCell(student.name),
      student.score,
      student.hidden ? 'Oculto no ranking' : 'Visível',
    ].join(';')
  );
  // BOM UTF-8 para abrir com acentuação correta no Excel PT-BR
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

export function parseBulkStudentNames(rawText: string): string[] {
  return rawText
    .split(/[\r\n,;]+/)
    .map((line) => line.replace(/^\s*\d+\s*[.)-]\s*/, '').trim())
    .filter((name) => name.length > 0);
}

function load(): AppState {
  try {
    const rawV2 = localStorage.getItem(KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.classes) && parsed.classes.length > 0) {
        const classes = parsed.classes
          .map((c, idx) => sanitizeClassRoom(c, idx))
          .filter((c): c is ClassRoom => c !== null);
        if (classes.length > 0) {
          return normalizeAppState({
            version: 2,
            activeClassId: typeof parsed.activeClassId === 'string' ? parsed.activeClassId : classes[0].id,
            classes,
          });
        }
      }
    }
  } catch {}

  // Migração automática do formato v1 sem perder alunos existentes
  try {
    const rawV1 = localStorage.getItem(KEY_V1);
    if (rawV1) {
      const migrated = migrateV1ToV2(JSON.parse(rawV1));
      if (migrated) {
        localStorage.setItem(KEY_V2, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {}

  const initial = createInitialAppState();
  try {
    localStorage.setItem(KEY_V2, JSON.stringify(initial));
  } catch {}
  return initial;
}

export function useStore(options?: { enableSync?: boolean }) {
  const enableSync = options?.enableSync ?? true;
  const [appState, setAppState] = useState<AppState>(load);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    enableSync ? (getSocket().connected ? 'connecting' : 'offline') : 'offline'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const ref = useRef(appState);
  const revisionRef = useRef<number>(0);
  const pendingSyncRef = useRef<boolean>(false);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    ref.current = appState;
  }, [appState]);

  const applyRemoteState = useCallback((remote: PersistedAppState) => {
    const normalized = normalizeAppState({
      version: 2,
      activeClassId: remote.activeClassId,
      classes: remote.classes,
    });
    revisionRef.current = Math.max(revisionRef.current, remote.revision);
    ref.current = normalized;
    try {
      localStorage.setItem(KEY_V2, JSON.stringify(normalized));
    } catch {}
    setAppState(normalized);
    setSyncStatus('synced');
    setLastSyncedAt(Date.now());
  }, []);

  const flushSyncToServer = useCallback(() => {
    if (!enableSync) return;
    const socket = getSocket();
    if (!socket.connected) {
      pendingSyncRef.current = true;
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    const snapshot = ref.current;
    socket.emit('state:sync', { state: snapshot }, (res) => {
      if (res.ok) {
        revisionRef.current = Math.max(revisionRef.current, res.state.revision);
        pendingSyncRef.current = false;
        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } else {
        pendingSyncRef.current = true;
        setSyncStatus('offline');
      }
    });
  }, [enableSync]);

  const scheduleSyncToServer = useCallback(() => {
    if (!enableSync) return;
    pendingSyncRef.current = true;
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      flushSyncToServer();
    }, 80);
  }, [enableSync, flushSyncToServer]);

  // Sincronização entre abas no mesmo navegador (fallback local instantâneo)
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === KEY_V2) {
        const next = load();
        ref.current = next;
        setAppState(next);
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  // Sincronização em tempo real entre dispositivos com o servidor (Socket.IO + persistência em disco)
  useEffect(() => {
    if (!enableSync) return;
    const socket = getSocket();

    const pullOrSeed = () => {
      if (pendingSyncRef.current) {
        flushSyncToServer();
        return;
      }

      setSyncStatus('connecting');
      socket.emit('state:get', (res) => {
        if (!res.ok) {
          setSyncStatus('offline');
          return;
        }

        if (res.hasPersistedData) {
          applyRemoteState(res.state);
        } else {
          // Servidor ainda sem arquivo salvo: migra automaticamente os dados do navegador para o disco
          socket.emit('state:seed', { state: ref.current }, (seedRes) => {
            if (seedRes.ok) {
              applyRemoteState(seedRes.state);
            } else {
              setSyncStatus('offline');
            }
          });
        }
      });
    };

    const onConnect = () => {
      pullOrSeed();
    };

    const onDisconnect = () => {
      setSyncStatus('offline');
    };

    const onConnectError = () => {
      setSyncStatus('offline');
    };

    const onStateUpdated = ({ state: remote, sourceSocketId }: { state: PersistedAppState; sourceSocketId?: string }) => {
      if (sourceSocketId && sourceSocketId === socket.id) return;
      if (remote.revision <= revisionRef.current) return;
      // Se há edição local pendente ainda não enviada, evita sobrescrever antes do flush
      if (pendingSyncRef.current) return;
      applyRemoteState(remote);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('state:updated', onStateUpdated);

    if (socket.connected) {
      pullOrSeed();
    }

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('state:updated', onStateUpdated);
    };
  }, [enableSync, applyRemoteState, flushSyncToServer]);

  const commit = useCallback(
    (fn: (current: AppState) => AppState) => {
      const next = normalizeAppState(fn(ref.current));
      ref.current = next;
      try {
        localStorage.setItem(KEY_V2, JSON.stringify(next));
      } catch (e) {
        console.warn('[Store] Erro ao salvar no localStorage:', e);
      }
      setAppState(next);
      scheduleSyncToServer();
      return next;
    },
    [scheduleSyncToServer]
  );

  const activeClass = useMemo(() => {
    return appState.classes.find((c) => c.id === appState.activeClassId) ?? appState.classes[0];
  }, [appState]);

  // Visão de compatibilidade com a turma ativa
  const state = useMemo<State>(
    () => ({
      className: activeClass.name,
      students: activeClass.students,
    }),
    [activeClass]
  );

  const getClassById = useCallback(
    (id?: string | null): ClassRoom => {
      if (id) {
        const found = appState.classes.find((c) => c.id === id);
        if (found) return found;
      }
      return appState.classes.find((c) => c.id === appState.activeClassId) ?? appState.classes[0];
    },
    [appState]
  );

  const update = useCallback(
    (fn: (s: State) => State, targetClassId?: string) => {
      commit((curr) => {
        const id = targetClassId ?? curr.activeClassId;
        const now = Date.now();
        return {
          ...curr,
          classes: curr.classes.map((cls) => {
            if (cls.id !== id) return cls;
            const updated = fn({ className: cls.name, students: cls.students });
            return {
              ...cls,
              name: updated.className,
              students: updated.students,
              updatedAt: now,
            };
          }),
        };
      });
    },
    [commit]
  );

  const selectClass = useCallback(
    (id: string) => {
      commit((curr) => {
        if (!curr.classes.some((c) => c.id === id)) return curr;
        return { ...curr, activeClassId: id };
      });
    },
    [commit]
  );

  const createClass = useCallback(
    (input: { name: string; color?: string; icon?: string; students?: Student[] }) => {
      const now = Date.now();
      const created: ClassRoom = {
        id: uid(),
        name: input.name.trim() || 'Nova Turma',
        color: input.color ?? CLASS_COLORS[ref.current.classes.length % CLASS_COLORS.length].value,
        icon: input.icon ?? CLASS_ICONS[ref.current.classes.length % CLASS_ICONS.length],
        students: input.students ?? [],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        activeClassId: created.id,
        classes: [...curr.classes, created],
      }));
      return created;
    },
    [commit]
  );

  const updateClass = useCallback(
    (id: string, patch: Partial<Pick<ClassRoom, 'name' | 'color' | 'icon' | 'archived'>>) => {
      commit((curr) => {
        const now = Date.now();
        const nextClasses = curr.classes.map((cls) =>
          cls.id === id
            ? {
                ...cls,
                ...patch,
                name: patch.name !== undefined ? patch.name : cls.name,
                updatedAt: now,
              }
            : cls
        );
        // Se arquivou a turma ativa, muda para outra turma não arquivada se existir
        let nextActiveId = curr.activeClassId;
        if (patch.archived && id === curr.activeClassId) {
          const fallback = nextClasses.find((c) => !c.archived && c.id !== id);
          if (fallback) nextActiveId = fallback.id;
        }
        return { ...curr, activeClassId: nextActiveId, classes: nextClasses };
      });
    },
    [commit]
  );

  const duplicateClass = useCallback(
    (id: string, includeScores = false): ClassRoom | null => {
      const source = ref.current.classes.find((c) => c.id === id);
      if (!source) return null;
      const now = Date.now();
      const copy: ClassRoom = {
        id: uid(),
        name: `${source.name} (Cópia)`,
        color: source.color,
        icon: source.icon,
        archived: false,
        createdAt: now,
        updatedAt: now,
        students: source.students.map((s) => ({
          ...s,
          id: uid(),
          score: includeScores ? s.score : 0,
        })),
      };
      commit((curr) => ({
        ...curr,
        activeClassId: copy.id,
        classes: [...curr.classes, copy],
      }));
      return copy;
    },
    [commit]
  );

  const deleteClass = useCallback(
    (id: string): boolean => {
      if (ref.current.classes.length <= 1) return false;
      commit((curr) => {
        const remaining = curr.classes.filter((c) => c.id !== id);
        if (remaining.length === 0) return curr;
        const nextActive =
          curr.activeClassId === id
            ? (remaining.find((c) => !c.archived) ?? remaining[0]).id
            : curr.activeClassId;
        return { ...curr, activeClassId: nextActive, classes: remaining };
      });
      return true;
    },
    [commit]
  );

  const resetClassScores = useCallback(
    (targetClassId?: string) => {
      update(
        (st) => ({
          ...st,
          students: st.students.map((s) => ({ ...s, score: 0 })),
        }),
        targetClassId
      );
    },
    [update]
  );

  const addScoreToAll = useCallback(
    (delta: number, includeHidden = false, targetClassId?: string) => {
      if (!delta) return;
      update(
        (st) => ({
          ...st,
          students: st.students.map((s) => {
            if (!includeHidden && s.hidden) return s;
            return { ...s, score: Math.max(0, s.score + delta) };
          }),
        }),
        targetClassId
      );
    },
    [update]
  );

  const bulkAddStudents = useCallback(
    (rawNames: string[], targetClassId?: string): number => {
      const id = targetClassId ?? ref.current.activeClassId;
      const target = ref.current.classes.find((c) => c.id === id);
      if (!target) return 0;

      const existing = new Set(target.students.map((s) => s.name.trim().toLowerCase()));
      const newStudents: Student[] = [];
      let avatarOffset = target.students.length;

      for (const rawName of rawNames) {
        const clean = rawName.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (existing.has(key)) continue;
        existing.add(key);

        const avatar = AVATARS[avatarOffset % AVATARS.length].id;
        avatarOffset += 1;
        newStudents.push({ id: uid(), name: clean, avatar, score: 0 });
      }

      if (newStudents.length === 0) return 0;

      update((st) => ({ ...st, students: [...st.students, ...newStudents] }), id);
      return newStudents.length;
    },
    [update]
  );

  const exportBackupJson = useCallback((): string => {
    const payload: BackupPayload = {
      app: 'ranking-turma',
      version: 2,
      exportedAt: new Date().toISOString(),
      activeClassId: ref.current.activeClassId,
      classes: ref.current.classes,
    };
    return JSON.stringify(payload, null, 2);
  }, []);

  const importBackupJson = useCallback(
    (
      rawJson: string,
      mode: 'replace' | 'merge'
    ): { ok: true; importedClasses: number; importedStudents: number } | { ok: false; error: string } => {
      const parsed = parseBackupJson(rawJson);
      if (!parsed.ok) return parsed;

      const importedStudents = parsed.classes.reduce((sum, c) => sum + c.students.length, 0);

      if (mode === 'replace') {
        commit(() => ({
          version: 2,
          activeClassId: parsed.activeClassId ?? parsed.classes[0].id,
          classes: parsed.classes,
        }));
      } else {
        // Mescla gerando novos IDs caso haja colisão para nunca sobrescrever turmas existentes
        const existingIds = new Set(ref.current.classes.map((c) => c.id));
        const mergedNew = parsed.classes.map((cls) => ({
          ...cls,
          id: existingIds.has(cls.id) ? uid() : cls.id,
          students: cls.students.map((s) => ({ ...s, id: uid() })),
        }));
        commit((curr) => ({
          ...curr,
          activeClassId: mergedNew[0]?.id ?? curr.activeClassId,
          classes: [...curr.classes, ...mergedNew],
        }));
      }

      return { ok: true, importedClasses: parsed.classes.length, importedStudents };
    },
    [commit]
  );

  const exportClassCsv = useCallback(
    (targetClassId?: string): string => {
      const cls = getClassById(targetClassId);
      return buildClassCsv(cls);
    },
    [getClassById]
  );

  const reset = useCallback(() => {
    commit(() => createInitialAppState());
  }, [commit]);

  return {
    appState,
    classes: appState.classes,
    activeClass,
    state,
    syncStatus,
    lastSyncedAt,
    forceSync: flushSyncToServer,
    getClassById,
    update,
    selectClass,
    createClass,
    updateClass,
    duplicateClass,
    deleteClass,
    resetClassScores,
    addScoreToAll,
    bulkAddStudents,
    exportBackupJson,
    importBackupJson,
    exportClassCsv,
    reset,
    uid,
  };
}

export type Store = ReturnType<typeof useStore>;
