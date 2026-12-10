// ─────────────────────────────────────────────────────────────────────────────
// stateStore.ts — Persistência para Turmas, Alunos e Pontuação
// Usa Cloud Firestore (Firebase) quando configurado, com espelho/fallback em JSON
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync } from 'fs';
import { copyFile, rename, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { COLLECTIONS, getFirestoreDb } from './firebase.js';

export interface Student {
  id: string;
  name: string;
  avatar: string;
  score: number;
  hidden?: boolean;
}

export interface ClassRoom {
  id: string;
  name: string;
  color: string;
  icon: string;
  students: Student[];
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface IncomingAppState {
  version?: number;
  activeClassId: string;
  classes: ClassRoom[];
}

export interface PersistedAppState {
  version: 2;
  revision: number;
  activeClassId: string;
  classes: ClassRoom[];
  updatedAt: number;
}

const DEFAULT_COLORS = ['#46178f', '#1368ce', '#26890c', '#d89e00', '#e21b3c', '#0aa5a5', '#e85d04', '#c9184a'];
const DEFAULT_ICONS = ['🏆', '📚', '🚀', '🧪', '🎨', '⚡', '🌎', '💻'];

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function getDataDir(): string {
  return process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : resolve(__dirname, '../../data');
}

function getFilePaths() {
  const dir = getDataDir();
  return {
    dir,
    primary: resolve(dir, 'classes.json'),
    backup: resolve(dir, 'classes.json.bak'),
    temp: resolve(dir, 'classes.json.tmp'),
  };
}

function uid(): string {
  return `${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultState(): PersistedAppState {
  const now = Date.now();
  const classId = uid();
  return {
    version: 2,
    revision: 0,
    activeClassId: classId,
    updatedAt: now,
    classes: [
      {
        id: classId,
        name: 'Ranking da Turma',
        color: DEFAULT_COLORS[0],
        icon: DEFAULT_ICONS[0],
        archived: false,
        createdAt: now,
        updatedAt: now,
        students: [
          ['Mariah', 2410, 'f-1'],
          ['Joaquim', 3750, 'm-2'],
          ['Kaique', 3610, 'm-5'],
          ['Hiago', 6050, 'a-3'],
          ['Katielly', 1460, 'f-4'],
          ['Cleibe', 7540, 'c-0'],
          ['Marki', 6860, 'r-1'],
          ['Vini', 1698, 'a-0'],
        ].map(([name, score, avatar]) => ({
          id: uid(),
          name: name as string,
          score: score as number,
          avatar: avatar as string,
        })),
      },
    ],
  };
}

function sanitizeStudent(raw: unknown): Student | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  if (!name) return null;
  const score =
    typeof obj.score === 'number' && Number.isFinite(obj.score) ? Math.max(0, Math.min(1_000_000_000, Math.round(obj.score))) : 0;
  const avatar = typeof obj.avatar === 'string' && obj.avatar.trim() ? obj.avatar.trim().slice(0, 32) : 'm-0';
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : uid();
  return {
    id,
    name,
    avatar,
    score,
    ...(obj.hidden ? { hidden: true } : {}),
  };
}

function sanitizeClassRoom(raw: unknown, idx: number): ClassRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 80) : `Turma ${idx + 1}`;
  const rawStudents = Array.isArray(obj.students) ? obj.students.slice(0, 200) : [];
  const students = rawStudents.map(sanitizeStudent).filter((s): s is Student => s !== null);
  const now = Date.now();

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : uid(),
    name,
    color:
      typeof obj.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(obj.color)
        ? obj.color
        : DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
    icon: typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim().slice(0, 16) : DEFAULT_ICONS[idx % DEFAULT_ICONS.length],
    students,
    archived: Boolean(obj.archived),
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : now,
  };
}

export function sanitizeIncomingState(
  raw: unknown
): { ok: true; activeClassId: string; classes: ClassRoom[] } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Estado inválido.' };
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.classes) || obj.classes.length === 0) {
    return { ok: false, error: 'É necessário informar ao menos uma turma.' };
  }

  const classes = obj.classes
    .slice(0, 50)
    .map((c, idx) => sanitizeClassRoom(c, idx))
    .filter((c): c is ClassRoom => c !== null);

  if (classes.length === 0) {
    return { ok: false, error: 'Nenhuma turma válida encontrada.' };
  }

  const requestedActive = typeof obj.activeClassId === 'string' ? obj.activeClassId : '';
  const hasActive = classes.some((c) => c.id === requestedActive);
  const firstVisible = classes.find((c) => !c.archived) ?? classes[0];

  return {
    ok: true,
    activeClassId: hasActive ? requestedActive : firstVisible.id,
    classes,
  };
}

// ─── Estado em memória + persistência serializada ─────────────────────────────

let currentState: PersistedAppState = createDefaultState();
let hasPersistedData = false;
let writeQueue: Promise<void> = Promise.resolve();
let syncedClassIds = new Set<string>();

interface FirestoreStateMeta {
  version?: number;
  revision?: number;
  activeClassId?: string;
  classOrder?: string[];
  updatedAt?: number;
}

function tryLoadFile(filePath: string): PersistedAppState | null {
  if (!existsSync(filePath)) return null;
  try {
    const raw = readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const sanitized = sanitizeIncomingState(parsed);
    if (!sanitized.ok) return null;
    return {
      version: 2,
      revision: typeof parsed.revision === 'number' && parsed.revision >= 1 ? parsed.revision : 1,
      activeClassId: sanitized.activeClassId,
      classes: sanitized.classes,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch (err) {
    console.warn(`[StateStore] Falha ao ler ${filePath}:`, err);
    return null;
  }
}

async function loadFromFirestore(): Promise<PersistedAppState | null> {
  const db = getFirestoreDb();
  if (!db) return null;

  const [metaSnap, classesSnap] = await Promise.all([
    db.collection(COLLECTIONS.META).doc('state').get(),
    db.collection(COLLECTIONS.CLASSES).get(),
  ]);

  if (classesSnap.empty) return null;

  const meta = (metaSnap.exists ? metaSnap.data() : {}) as FirestoreStateMeta;
  const rawClasses = classesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  if (Array.isArray(meta.classOrder) && meta.classOrder.length > 0) {
    const orderMap = new Map(meta.classOrder.map((id, index) => [id, index]));
    rawClasses.sort((a, b) => {
      const idxA = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const idxB = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });
  }

  const sanitized = sanitizeIncomingState({
    activeClassId: meta.activeClassId,
    classes: rawClasses,
  });
  if (!sanitized.ok) return null;

  syncedClassIds = new Set(sanitized.classes.map((c) => c.id));

  return {
    version: 2,
    revision: typeof meta.revision === 'number' && meta.revision >= 1 ? meta.revision : 1,
    activeClassId: sanitized.activeClassId,
    classes: sanitized.classes,
    updatedAt: typeof meta.updatedAt === 'number' ? meta.updatedAt : Date.now(),
  };
}

async function writeToFirestore(snapshot: PersistedAppState): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;

  const nextIds = new Set(snapshot.classes.map((c) => c.id));
  const removedIds = [...syncedClassIds].filter((id) => !nextIds.has(id));

  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];

  for (const cls of snapshot.classes) {
    const ref = db.collection(COLLECTIONS.CLASSES).doc(cls.id);
    ops.push((batch) => batch.set(ref, cls));
  }

  for (const removedId of removedIds) {
    const ref = db.collection(COLLECTIONS.CLASSES).doc(removedId);
    ops.push((batch) => batch.delete(ref));
  }

  const metaRef = db.collection(COLLECTIONS.META).doc('state');
  ops.push((batch) =>
    batch.set(metaRef, {
      version: snapshot.version,
      revision: snapshot.revision,
      activeClassId: snapshot.activeClassId,
      classOrder: snapshot.classes.map((c) => c.id),
      updatedAt: snapshot.updatedAt,
    })
  );

  // Firestore limita 500 operações por WriteBatch
  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    for (const apply of ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await batch.commit();
  }

  syncedClassIds = nextIds;
}

export async function initStateStore(): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });

  const db = getFirestoreDb();
  if (db) {
    try {
      const fromCloud = await loadFromFirestore();
      if (fromCloud) {
        currentState = fromCloud;
        hasPersistedData = true;
        console.log(
          `[StateStore] Dados carregados do Cloud Firestore (${fromCloud.classes.length} turma(s), revisão #${fromCloud.revision})`
        );
        return;
      }

      // Firestore vazio: migra automaticamente dados locais existentes, se houver
      const localSeed = tryLoadFile(paths.primary) ?? tryLoadFile(paths.backup);
      if (localSeed) {
        currentState = localSeed;
        hasPersistedData = true;
        await writeToFirestore(localSeed);
        console.log(
          `[StateStore] Migradas ${localSeed.classes.length} turma(s) do JSON local para o Cloud Firestore.`
        );
        return;
      }

      currentState = createDefaultState();
      hasPersistedData = false;
      console.log('[StateStore] Cloud Firestore vazio. Aguardando primeiro seed/salvamento.');
      return;
    } catch (err) {
      console.error('[StateStore] Erro ao carregar do Cloud Firestore, usando fallback local:', err);
    }
  }

  const loaded = tryLoadFile(paths.primary) ?? tryLoadFile(paths.backup);
  if (loaded) {
    currentState = loaded;
    hasPersistedData = true;
    console.log(
      `[StateStore] Dados carregados do disco (${loaded.classes.length} turma(s), revisão #${loaded.revision})`
    );
  } else {
    currentState = createDefaultState();
    hasPersistedData = false;
    console.log('[StateStore] Nenhum arquivo salvo ainda. Aguardando primeiro seed/salvamento.');
  }
}

async function atomicWrite(snapshot: PersistedAppState): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });

  const payload = JSON.stringify(snapshot, null, 2);
  await writeFile(paths.temp, payload, 'utf-8');

  if (existsSync(paths.primary)) {
    try {
      await copyFile(paths.primary, paths.backup);
    } catch {
      // backup é melhor esforço
    }
  }

  // Retry curto para evitar EPERM/EBUSY transitório no Windows em gravações rápidas
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await rename(paths.temp, paths.primary);
      return;
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
    }
  }

  // Fallback direto se rename falhar repetidamente
  try {
    await writeFile(paths.primary, payload, 'utf-8');
  } catch {
    throw lastError;
  }
}

function enqueueWrite(snapshot: PersistedAppState): Promise<void> {
  writeQueue = writeQueue
    .then(async () => {
      if (getFirestoreDb()) {
        await writeToFirestore(snapshot);
      }
      await atomicWrite(snapshot);
    })
    .catch((err) => {
      console.error('[StateStore] Erro ao persistir dados:', err);
    });
  return writeQueue;
}

export function getStateSnapshot(): { state: PersistedAppState; hasPersistedData: boolean } {
  return { state: currentState, hasPersistedData };
}

export async function saveState(
  incoming: unknown
): Promise<{ ok: true; state: PersistedAppState } | { ok: false; error: string }> {
  const sanitized = sanitizeIncomingState(incoming);
  if (!sanitized.ok) return sanitized;

  const next: PersistedAppState = {
    version: 2,
    revision: currentState.revision + 1,
    activeClassId: sanitized.activeClassId,
    classes: sanitized.classes,
    updatedAt: Date.now(),
  };

  currentState = next;
  hasPersistedData = true;
  await enqueueWrite(next);

  return { ok: true, state: next };
}

export async function seedStateIfEmpty(
  incoming: unknown
): Promise<{ ok: true; state: PersistedAppState; seeded: boolean } | { ok: false; error: string }> {
  if (hasPersistedData) {
    return { ok: true, state: currentState, seeded: false };
  }

  const saved = await saveState(incoming);
  if (!saved.ok) return saved;
  console.log(`[StateStore] Dados iniciais migrados do navegador (${saved.state.classes.length} turma(s))`);
  return { ok: true, state: saved.state, seeded: true };
}
