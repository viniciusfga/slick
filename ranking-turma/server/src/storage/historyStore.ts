// ─────────────────────────────────────────────────────────────────────────────
// historyStore.ts — Persistência do Histórico de Relatórios por Turma
// Usa Cloud Firestore (Firebase) quando configurado, com espelho/fallback em JSON
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync } from 'fs';
import { copyFile, rename, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import type { QuizFinalReport } from '../rooms/roomTypes.js';
import { COLLECTIONS, getFirestoreDb } from './firebase.js';

export interface QuizHistoryEntry {
  id: string;
  classId: string;
  className: string;
  savedAt: number;
  appliedPointsToRanking: boolean;
  report: QuizFinalReport;
}

interface PersistedHistoryFile {
  version: 1;
  updatedAt: number;
  entries: QuizHistoryEntry[];
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function getDataDir(): string {
  return process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : resolve(__dirname, '../../data');
}

function getFilePaths() {
  const dir = getDataDir();
  return {
    dir,
    primary: resolve(dir, 'history.json'),
    backup: resolve(dir, 'history.json.bak'),
    temp: resolve(dir, 'history.json.tmp'),
  };
}

function uid(): string {
  return `hist-${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 7)}`;
}

let currentHistory: PersistedHistoryFile = {
  version: 1,
  updatedAt: Date.now(),
  entries: [],
};
let writeQueue: Promise<void> = Promise.resolve();

function tryLoad(filePath: string): PersistedHistoryFile | null {
  if (!existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as Partial<PersistedHistoryFile>;
    if (!parsed || !Array.isArray(parsed.entries)) return null;
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      entries: parsed.entries.filter((e): e is QuizHistoryEntry => Boolean(e && e.id && e.report)),
    };
  } catch (err) {
    console.warn(`[HistoryStore] Falha ao ler ${filePath}:`, err);
    return null;
  }
}

async function atomicWrite(snapshot: PersistedHistoryFile): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });
  const payload = JSON.stringify(snapshot, null, 2);
  await writeFile(paths.temp, payload, 'utf-8');

  if (existsSync(paths.primary)) {
    try {
      await copyFile(paths.primary, paths.backup);
    } catch {}
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await rename(paths.temp, paths.primary);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
    }
  }
  await writeFile(paths.primary, payload, 'utf-8');
}

async function loadFromFirestore(): Promise<PersistedHistoryFile | null> {
  const db = getFirestoreDb();
  if (!db) return null;

  const snap = await db
    .collection(COLLECTIONS.HISTORY)
    .orderBy('savedAt', 'desc')
    .limit(200)
    .get();

  if (snap.empty) return null;

  const entries = snap.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }) as QuizHistoryEntry)
    .filter((e): e is QuizHistoryEntry => Boolean(e && e.id && e.report));

  return {
    version: 1,
    updatedAt: entries[0]?.savedAt ?? Date.now(),
    entries,
  };
}

async function migrateHistoryToFirestore(entries: QuizHistoryEntry[]): Promise<void> {
  const db = getFirestoreDb();
  if (!db || entries.length === 0) return;

  const CHUNK_SIZE = 450;
  for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    for (const entry of entries.slice(i, i + CHUNK_SIZE)) {
      batch.set(db.collection(COLLECTIONS.HISTORY).doc(entry.id), entry);
    }
    await batch.commit();
  }
}

function enqueueWrite(
  snapshot: PersistedHistoryFile,
  delta?: { upsert?: QuizHistoryEntry; deleteIds?: string[] }
): Promise<void> {
  writeQueue = writeQueue
    .then(async () => {
      const db = getFirestoreDb();
      if (db && delta) {
        const batch = db.batch();
        if (delta.upsert) {
          batch.set(db.collection(COLLECTIONS.HISTORY).doc(delta.upsert.id), delta.upsert);
        }
        for (const id of delta.deleteIds ?? []) {
          batch.delete(db.collection(COLLECTIONS.HISTORY).doc(id));
        }
        await batch.commit();
      }
      await atomicWrite(snapshot);
    })
    .catch((err) => console.error('[HistoryStore] Erro ao gravar histórico:', err));
  return writeQueue;
}

export async function initHistoryStore(): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });

  const db = getFirestoreDb();
  if (db) {
    try {
      const fromCloud = await loadFromFirestore();
      if (fromCloud) {
        currentHistory = fromCloud;
        console.log(
          `[HistoryStore] ${fromCloud.entries.length} relatório(s) carregado(s) do Cloud Firestore.`
        );
        return;
      }

      const localSeed = tryLoad(paths.primary) ?? tryLoad(paths.backup);
      if (localSeed && localSeed.entries.length > 0) {
        currentHistory = localSeed;
        await migrateHistoryToFirestore(localSeed.entries);
        console.log(
          `[HistoryStore] Migrados ${localSeed.entries.length} relatório(s) do JSON local para o Cloud Firestore.`
        );
        return;
      }

      currentHistory = { version: 1, updatedAt: Date.now(), entries: [] };
      return;
    } catch (err) {
      console.error('[HistoryStore] Erro ao carregar do Cloud Firestore, usando fallback local:', err);
    }
  }

  const loaded = tryLoad(paths.primary) ?? tryLoad(paths.backup);
  if (loaded) {
    currentHistory = loaded;
    console.log(`[HistoryStore] ${loaded.entries.length} relatório(s) carregado(s) do histórico.`);
  } else {
    currentHistory = { version: 1, updatedAt: Date.now(), entries: [] };
  }
}

export function listHistory(classId?: string): QuizHistoryEntry[] {
  if (!classId) return currentHistory.entries;
  return currentHistory.entries.filter((e) => e.classId === classId);
}

export async function addHistoryEntry(input: {
  classId: string;
  className: string;
  appliedPointsToRanking?: boolean;
  report: QuizFinalReport;
}): Promise<{ ok: true; entry: QuizHistoryEntry } | { ok: false; error: string }> {
  if (!input.classId || !input.report || !input.report.quizTitle) {
    return { ok: false, error: 'Dados do relatório inválidos.' };
  }

  const entry: QuizHistoryEntry = {
    id: uid(),
    classId: input.classId,
    className: input.className || 'Turma',
    savedAt: Date.now(),
    appliedPointsToRanking: Boolean(input.appliedPointsToRanking),
    report: input.report,
  };

  const combined = [entry, ...currentHistory.entries];
  const kept = combined.slice(0, 200);
  const overflowIds = combined.slice(200).map((e) => e.id);

  currentHistory = {
    version: 1,
    updatedAt: Date.now(),
    entries: kept,
  };

  await enqueueWrite(currentHistory, { upsert: entry, deleteIds: overflowIds });
  return { ok: true, entry };
}

export async function deleteHistoryEntry(id: string): Promise<boolean> {
  const next = currentHistory.entries.filter((e) => e.id !== id);
  if (next.length === currentHistory.entries.length) return false;
  currentHistory = { version: 1, updatedAt: Date.now(), entries: next };
  await enqueueWrite(currentHistory, { deleteIds: [id] });
  return true;
}
