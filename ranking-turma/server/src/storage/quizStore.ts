// ─────────────────────────────────────────────────────────────────────────────
// quizStore.ts — Persistência para Questionários (Quizzes)
// Usa Cloud Firestore (Firebase) quando configurado, com espelho/fallback em JSON
// ─────────────────────────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync } from 'fs';
import { copyFile, rename, writeFile } from 'fs/promises';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { COLLECTIONS, getFirestoreDb } from './firebase.js';
import { sanitizeImageUrl } from '../security.js';

export type QuestionType = 'multiple_choice' | 'true_false';
export type PointsMode = 'normal' | 'double' | 'none';
export type TimeLimitSeconds = 10 | 15 | 20 | 30 | 45 | 60;

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: QuizOption[];
  timeLimit: TimeLimitSeconds;
  pointsMode: PointsMode;
  explanation?: string;
  imageUrl?: string;
}

export interface QuizScoringConfig {
  basePoints: number;
  speedBonusEnabled: boolean;
  streakBonusEnabled: boolean;
  streakStep: number;
  streakMaxBonus: number;
}

export const DEFAULT_SCORING_CONFIG: QuizScoringConfig = {
  basePoints: 1000,
  speedBonusEnabled: true,
  streakBonusEnabled: true,
  streakStep: 100,
  streakMaxBonus: 500,
};

export interface Quiz {
  id: string;
  title: string;
  description: string;
  category: string;
  color: string;
  icon: string;
  scoring?: QuizScoringConfig;
  questions: QuizQuestion[];
  createdAt: number;
  updatedAt: number;
}

export interface PersistedQuizzesFile {
  version: 1;
  revision: number;
  updatedAt: number;
  quizzes: Quiz[];
}

const VALID_TIME_LIMITS = new Set<number>([10, 15, 20, 30, 45, 60]);
const VALID_POINTS_MODES = new Set<string>(['normal', 'double', 'none']);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function getDataDir(): string {
  return process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : resolve(__dirname, '../../data');
}

function getFilePaths() {
  const dir = getDataDir();
  return {
    dir,
    primary: resolve(dir, 'quizzes.json'),
    backup: resolve(dir, 'quizzes.json.bak'),
    temp: resolve(dir, 'quizzes.json.tmp'),
  };
}

function uid(): string {
  return `q${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 8)}`;
}

export function createStarterQuizzes(): Quiz[] {
  const now = Date.now();
  return [
    {
      id: 'quiz-demo-geral',
      title: 'Desafio de Conhecimentos Gerais',
      description: 'Quiz pronto para testar em sala com perguntas variadas de ciência, geografia e curiosidades.',
      category: 'Geral',
      color: '#1368ce',
      icon: '🌎',
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q-geral-1',
          type: 'multiple_choice',
          prompt: 'Qual é o maior planeta do Sistema Solar?',
          timeLimit: 20,
          pointsMode: 'normal',
          explanation: 'Júpiter é um gigante gasoso com mais de 11 vezes o diâmetro da Terra.',
          options: [
            { id: 'o1', text: 'Saturno', isCorrect: false },
            { id: 'o2', text: 'Júpiter', isCorrect: true },
            { id: 'o3', text: 'Netuno', isCorrect: false },
            { id: 'o4', text: 'Marte', isCorrect: false },
          ],
        },
        {
          id: 'q-geral-2',
          type: 'true_false',
          prompt: 'A água ferve a 100 °C ao nível do mar.',
          timeLimit: 15,
          pointsMode: 'normal',
          explanation: 'Ao nível do mar (1 atm), o ponto de ebulição da água pura é exatamente 100 °C.',
          options: [
            { id: 'o1', text: 'Verdadeiro', isCorrect: true },
            { id: 'o2', text: 'Falso', isCorrect: false },
          ],
        },
        {
          id: 'q-geral-3',
          type: 'multiple_choice',
          prompt: 'Qual destes biomas é exclusivamente brasileiro?',
          timeLimit: 20,
          pointsMode: 'double',
          explanation: 'A Caatinga existe apenas no Brasil, cobrindo grande parte da região Nordeste.',
          options: [
            { id: 'o1', text: 'Amazônia', isCorrect: false },
            { id: 'o2', text: 'Pantanal', isCorrect: false },
            { id: 'o3', text: 'Caatinga', isCorrect: true },
            { id: 'o4', text: 'Pampa', isCorrect: false },
          ],
        },
      ],
    },
    {
      id: 'quiz-demo-mat',
      title: 'Maratona de Matemática Rápida',
      description: 'Desafios curtos de cálculo mental e lógica para aquecer a turma.',
      category: 'Matemática',
      color: '#26890c',
      icon: '⚡',
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q-mat-1',
          type: 'multiple_choice',
          prompt: 'Quanto é 12 × 8?',
          timeLimit: 15,
          pointsMode: 'normal',
          explanation: '10 × 8 = 80 e 2 × 8 = 16; somando os dois temos 96.',
          options: [
            { id: 'o1', text: '84', isCorrect: false },
            { id: 'o2', text: '92', isCorrect: false },
            { id: 'o3', text: '96', isCorrect: true },
            { id: 'o4', text: '108', isCorrect: false },
          ],
        },
        {
          id: 'q-mat-2',
          type: 'true_false',
          prompt: 'Todo número primo maior que 2 é ímpar.',
          timeLimit: 15,
          pointsMode: 'normal',
          explanation: 'Qualquer número par maior que 2 é divisível por 2, portanto não é primo.',
          options: [
            { id: 'o1', text: 'Verdadeiro', isCorrect: true },
            { id: 'o2', text: 'Falso', isCorrect: false },
          ],
        },
        {
          id: 'q-mat-3',
          type: 'multiple_choice',
          prompt: 'Se um triângulo tem ângulos de 50° e 60°, qual é o terceiro ângulo?',
          timeLimit: 20,
          pointsMode: 'double',
          explanation: 'A soma dos ângulos internos de qualquer triângulo é 180°. 180° - 110° = 70°.',
          options: [
            { id: 'o1', text: '60°', isCorrect: false },
            { id: 'o2', text: '70°', isCorrect: true },
            { id: 'o3', text: '80°', isCorrect: false },
            { id: 'o4', text: '90°', isCorrect: false },
          ],
        },
      ],
    },
  ];
}

function sanitizeOption(raw: unknown, idx: number): QuizOption | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 200) : '';
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `opt-${idx + 1}`,
    text,
    isCorrect: Boolean(obj.isCorrect),
  };
}

function sanitizeQuestion(raw: unknown): QuizQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type: QuestionType = obj.type === 'true_false' ? 'true_false' : 'multiple_choice';
  const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim().slice(0, 500) : '';
  const rawOptions = Array.isArray(obj.options) ? obj.options : [];
  let options = rawOptions
    .slice(0, type === 'true_false' ? 2 : 4)
    .map(sanitizeOption)
    .filter((o): o is QuizOption => o !== null);

  if (type === 'true_false' && options.length < 2) {
    options = [
      { id: 'tf-true', text: 'Verdadeiro', isCorrect: true },
      { id: 'tf-false', text: 'Falso', isCorrect: false },
    ];
  } else if (options.length < 2) {
    while (options.length < 2) {
      options.push({ id: `opt-${options.length + 1}`, text: '', isCorrect: false });
    }
  }

  const timeNum = typeof obj.timeLimit === 'number' ? obj.timeLimit : 20;
  const timeLimit = (VALID_TIME_LIMITS.has(timeNum) ? timeNum : 20) as TimeLimitSeconds;
  const pointsMode = (
    typeof obj.pointsMode === 'string' && VALID_POINTS_MODES.has(obj.pointsMode) ? obj.pointsMode : 'normal'
  ) as PointsMode;

  const explanation =
    typeof obj.explanation === 'string' && obj.explanation.trim()
      ? obj.explanation.trim().slice(0, 600)
      : undefined;
  const imageUrl = sanitizeImageUrl(obj.imageUrl);

  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : uid(),
    type,
    prompt,
    options,
    timeLimit,
    pointsMode,
    ...(explanation ? { explanation } : {}),
    ...(imageUrl ? { imageUrl } : {}),
  };
}

function sanitizeScoring(raw: unknown): QuizScoringConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SCORING_CONFIG };
  const obj = raw as Record<string, unknown>;
  const basePoints =
    typeof obj.basePoints === 'number' && Number.isFinite(obj.basePoints)
      ? Math.max(100, Math.min(5000, Math.round(obj.basePoints)))
      : DEFAULT_SCORING_CONFIG.basePoints;
  const streakStep =
    typeof obj.streakStep === 'number' && Number.isFinite(obj.streakStep)
      ? Math.max(0, Math.min(500, Math.round(obj.streakStep)))
      : DEFAULT_SCORING_CONFIG.streakStep;
  const streakMaxBonus =
    typeof obj.streakMaxBonus === 'number' && Number.isFinite(obj.streakMaxBonus)
      ? Math.max(0, Math.min(2000, Math.round(obj.streakMaxBonus)))
      : DEFAULT_SCORING_CONFIG.streakMaxBonus;

  return {
    basePoints,
    speedBonusEnabled: obj.speedBonusEnabled !== false,
    streakBonusEnabled: obj.streakBonusEnabled !== false,
    streakStep,
    streakMaxBonus,
  };
}

export function sanitizeQuiz(raw: unknown): { ok: true; quiz: Quiz } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Questionário inválido.' };
  }
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
  if (!title) {
    return { ok: false, error: 'O título do questionário é obrigatório.' };
  }

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions.slice(0, 100) : [];
  const questions = rawQuestions.map(sanitizeQuestion).filter((q): q is QuizQuestion => q !== null);
  if (questions.length === 0) {
    return { ok: false, error: 'O questionário precisa ter pelo menos 1 pergunta.' };
  }

  const now = Date.now();
  return {
    ok: true,
    quiz: {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : uid(),
      title,
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 500) : '',
      category: typeof obj.category === 'string' && obj.category.trim() ? obj.category.trim().slice(0, 60) : 'Geral',
      color: typeof obj.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(obj.color) ? obj.color : '#46178f',
      icon: typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim() : '❓',
      scoring: sanitizeScoring(obj.scoring),
      questions,
      createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : now,
      updatedAt: now,
    },
  };
}

// ─── Estado em memória + gravação atômica ─────────────────────────────────────

let currentData: PersistedQuizzesFile = {
  version: 1,
  revision: 0,
  updatedAt: Date.now(),
  quizzes: createStarterQuizzes(),
};
let writeQueue: Promise<void> = Promise.resolve();

function tryLoadFile(filePath: string): PersistedQuizzesFile | null {
  if (!existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf-8')) as Partial<PersistedQuizzesFile>;
    if (!parsed || !Array.isArray(parsed.quizzes)) return null;
    const quizzes = parsed.quizzes
      .map((q) => sanitizeQuiz(q))
      .filter((r): r is { ok: true; quiz: Quiz } => r.ok)
      .map((r) => r.quiz);

    return {
      version: 1,
      revision: typeof parsed.revision === 'number' && parsed.revision >= 1 ? parsed.revision : 1,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      quizzes,
    };
  } catch (err) {
    console.warn(`[QuizStore] Falha ao ler ${filePath}:`, err);
    return null;
  }
}

async function atomicWrite(snapshot: PersistedQuizzesFile): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });

  const payload = JSON.stringify(snapshot, null, 2);
  await writeFile(paths.temp, payload, 'utf-8');

  if (existsSync(paths.primary)) {
    try {
      await copyFile(paths.primary, paths.backup);
    } catch {}
  }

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

  try {
    await writeFile(paths.primary, payload, 'utf-8');
  } catch {
    throw lastError;
  }
}

interface FirestoreQuizzesMeta {
  version?: number;
  revision?: number;
  quizOrder?: string[];
  updatedAt?: number;
}

async function loadFromFirestore(): Promise<PersistedQuizzesFile | null> {
  const db = getFirestoreDb();
  if (!db) return null;

  const [metaSnap, quizzesSnap] = await Promise.all([
    db.collection(COLLECTIONS.META).doc('quizzes').get(),
    db.collection(COLLECTIONS.QUIZZES).get(),
  ]);

  if (!metaSnap.exists && quizzesSnap.empty) return null;

  const meta = (metaSnap.exists ? metaSnap.data() : {}) as FirestoreQuizzesMeta;
  const rawQuizzes = quizzesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  if (Array.isArray(meta.quizOrder) && meta.quizOrder.length > 0) {
    const orderMap = new Map(meta.quizOrder.map((id, index) => [id, index]));
    rawQuizzes.sort((a, b) => {
      const idxA = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const idxB = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });
  }

  const quizzes = rawQuizzes
    .map((q) => sanitizeQuiz(q))
    .filter((r): r is { ok: true; quiz: Quiz } => r.ok)
    .map((r) => r.quiz);

  return {
    version: 1,
    revision: typeof meta.revision === 'number' && meta.revision >= 1 ? meta.revision : 1,
    updatedAt: typeof meta.updatedAt === 'number' ? meta.updatedAt : Date.now(),
    quizzes,
  };
}

async function writeAllQuizzesToFirestore(snapshot: PersistedQuizzesFile): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;

  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = snapshot.quizzes.map((quiz) => {
    const ref = db.collection(COLLECTIONS.QUIZZES).doc(quiz.id);
    return (batch) => batch.set(ref, quiz);
  });

  const metaRef = db.collection(COLLECTIONS.META).doc('quizzes');
  ops.push((batch) =>
    batch.set(metaRef, {
      version: snapshot.version,
      revision: snapshot.revision,
      quizOrder: snapshot.quizzes.map((q) => q.id),
      updatedAt: snapshot.updatedAt,
    })
  );

  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    for (const apply of ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await batch.commit();
  }
}

async function writeQuizzesDeltaToFirestore(
  snapshot: PersistedQuizzesFile,
  options: { upsert?: Quiz[]; deleteIds?: string[] }
): Promise<void> {
  const db = getFirestoreDb();
  if (!db) return;

  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];

  for (const quiz of options.upsert ?? []) {
    const ref = db.collection(COLLECTIONS.QUIZZES).doc(quiz.id);
    ops.push((batch) => batch.set(ref, quiz));
  }

  for (const id of options.deleteIds ?? []) {
    const ref = db.collection(COLLECTIONS.QUIZZES).doc(id);
    ops.push((batch) => batch.delete(ref));
  }

  const metaRef = db.collection(COLLECTIONS.META).doc('quizzes');
  ops.push((batch) =>
    batch.set(metaRef, {
      version: snapshot.version,
      revision: snapshot.revision,
      quizOrder: snapshot.quizzes.map((q) => q.id),
      updatedAt: snapshot.updatedAt,
    })
  );

  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = db.batch();
    for (const apply of ops.slice(i, i + CHUNK_SIZE)) {
      apply(batch);
    }
    await batch.commit();
  }
}

function enqueueWrite(
  snapshot: PersistedQuizzesFile,
  delta?: { upsert?: Quiz[]; deleteIds?: string[]; fullSync?: boolean }
): Promise<void> {
  writeQueue = writeQueue
    .then(async () => {
      if (getFirestoreDb()) {
        if (delta?.fullSync || !delta) {
          await writeAllQuizzesToFirestore(snapshot);
        } else {
          await writeQuizzesDeltaToFirestore(snapshot, delta);
        }
      }
      await atomicWrite(snapshot);
    })
    .catch((err) => {
      console.error('[QuizStore] Erro ao persistir quizzes:', err);
    });
  return writeQueue;
}

export async function initQuizStore(): Promise<void> {
  const paths = getFilePaths();
  mkdirSync(paths.dir, { recursive: true });

  const db = getFirestoreDb();
  if (db) {
    try {
      const fromCloud = await loadFromFirestore();
      if (fromCloud) {
        currentData = fromCloud;
        console.log(
          `[QuizStore] ${fromCloud.quizzes.length} questionário(s) carregado(s) do Cloud Firestore (revisão #${fromCloud.revision})`
        );
        return;
      }

      const localSeed = tryLoadFile(paths.primary) ?? tryLoadFile(paths.backup);
      if (localSeed) {
        currentData = localSeed;
        await writeAllQuizzesToFirestore(localSeed);
        console.log(
          `[QuizStore] Migrados ${localSeed.quizzes.length} questionário(s) do JSON local para o Cloud Firestore.`
        );
        return;
      }

      currentData = {
        version: 1,
        revision: 1,
        updatedAt: Date.now(),
        quizzes: createStarterQuizzes(),
      };
      await enqueueWrite(currentData, { fullSync: true });
      console.log(
        `[QuizStore] Criados ${currentData.quizzes.length} questionários iniciais de demonstração no Cloud Firestore.`
      );
      return;
    } catch (err) {
      console.error('[QuizStore] Erro ao carregar do Cloud Firestore, usando fallback local:', err);
    }
  }

  const loaded = tryLoadFile(paths.primary) ?? tryLoadFile(paths.backup);
  if (loaded) {
    currentData = loaded;
    console.log(`[QuizStore] ${loaded.quizzes.length} questionário(s) carregado(s) do disco (revisão #${loaded.revision})`);
  } else {
    currentData = {
      version: 1,
      revision: 1,
      updatedAt: Date.now(),
      quizzes: createStarterQuizzes(),
    };
    void enqueueWrite(currentData);
    console.log(`[QuizStore] Criados ${currentData.quizzes.length} questionários iniciais de demonstração.`);
  }
}

export function getQuizzesSnapshot(): { quizzes: Quiz[]; revision: number } {
  return { quizzes: currentData.quizzes, revision: currentData.revision };
}

export async function upsertQuiz(
  rawQuiz: unknown
): Promise<{ ok: true; quiz: Quiz; quizzes: Quiz[]; revision: number } | { ok: false; error: string }> {
  const sanitized = sanitizeQuiz(rawQuiz);
  if (!sanitized.ok) return sanitized;

  const existsIdx = currentData.quizzes.findIndex((q) => q.id === sanitized.quiz.id);
  const nextList = [...currentData.quizzes];
  if (existsIdx >= 0) {
    sanitized.quiz.createdAt = nextList[existsIdx].createdAt;
    nextList[existsIdx] = sanitized.quiz;
  } else {
    nextList.unshift(sanitized.quiz);
  }

  currentData = {
    version: 1,
    revision: currentData.revision + 1,
    updatedAt: Date.now(),
    quizzes: nextList,
  };

  await enqueueWrite(currentData, { upsert: [sanitized.quiz] });
  return { ok: true, quiz: sanitized.quiz, quizzes: currentData.quizzes, revision: currentData.revision };
}

export async function removeQuiz(
  quizId: string
): Promise<{ ok: true; quizzes: Quiz[]; revision: number } | { ok: false; error: string }> {
  const nextList = currentData.quizzes.filter((q) => q.id !== quizId);
  if (nextList.length === currentData.quizzes.length) {
    return { ok: false, error: 'Questionário não encontrado.' };
  }

  currentData = {
    version: 1,
    revision: currentData.revision + 1,
    updatedAt: Date.now(),
    quizzes: nextList,
  };

  await enqueueWrite(currentData, { deleteIds: [quizId] });
  return { ok: true, quizzes: currentData.quizzes, revision: currentData.revision };
}

export async function importQuizzes(
  rawItems: unknown[]
): Promise<{ ok: true; importedCount: number; quizzes: Quiz[]; revision: number } | { ok: false; error: string }> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Nenhum questionário encontrado para importar.' };
  }

  const existingIds = new Set(currentData.quizzes.map((q) => q.id));
  const imported: Quiz[] = [];

  for (const item of rawItems) {
    const res = sanitizeQuiz(item);
    if (!res.ok) continue;
    const quiz = res.quiz;
    if (existingIds.has(quiz.id)) {
      quiz.id = uid();
    }
    existingIds.add(quiz.id);
    imported.push(quiz);
  }

  if (imported.length === 0) {
    return { ok: false, error: 'Nenhum questionário válido encontrado no arquivo.' };
  }

  currentData = {
    version: 1,
    revision: currentData.revision + 1,
    updatedAt: Date.now(),
    quizzes: [...imported, ...currentData.quizzes],
  };

  await enqueueWrite(currentData, { upsert: imported });
  return {
    ok: true,
    importedCount: imported.length,
    quizzes: currentData.quizzes,
    revision: currentData.revision,
  };
}
