// ─────────────────────────────────────────────────────────────────────────────
// quiz.ts — Tipos, constantes visuais, fábricas e validação de Questionários
// ─────────────────────────────────────────────────────────────────────────────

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

export const QUIZ_CATEGORIES = [
  'Geral',
  'Matemática',
  'Ciências',
  'História',
  'Geografia',
  'Português',
  'Inglês',
  'Tecnologia',
  'Artes',
] as const;

export const QUIZ_COLORS = [
  '#46178f',
  '#1368ce',
  '#26890c',
  '#d89e00',
  '#e21b3c',
  '#0aa5a5',
  '#e85d04',
  '#c9184a',
] as const;

export const QUIZ_ICONS = ['❓', '🧠', '⚡', '🌎', '🧪', '📐', '📖', '💻', '🎨', '🏆', '🚀', '🎯'] as const;

export const QUIZ_TIME_LIMITS: TimeLimitSeconds[] = [10, 15, 20, 30, 45, 60];

export const QUIZ_POINTS_OPTIONS: Array<{ value: PointsMode; label: string; points: number }> = [
  { value: 'normal', label: 'Normal (1.000 pts)', points: 1000 },
  { value: 'double', label: 'Dobro (2.000 pts)', points: 2000 },
  { value: 'none', label: 'Sem pontos (0 pts)', points: 0 },
];

export const OPTION_THEMES = [
  { bg: 'bg-[#e21b3c]', hover: 'hover:bg-[#c81633]', shape: '▲', label: 'Vermelho' },
  { bg: 'bg-[#1368ce]', hover: 'hover:bg-[#0f57ad]', shape: '◆', label: 'Azul' },
  { bg: 'bg-[#d89e00]', hover: 'hover:bg-[#bc8900]', shape: '●', label: 'Amarelo' },
  { bg: 'bg-[#26890c]', hover: 'hover:bg-[#1f7209]', shape: '■', label: 'Verde' },
] as const;

export function quizUid(prefix = 'q'): string {
  return `${prefix}-${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyQuestion(type: QuestionType = 'multiple_choice'): QuizQuestion {
  if (type === 'true_false') {
    return {
      id: quizUid('qn'),
      type: 'true_false',
      prompt: '',
      timeLimit: 15,
      pointsMode: 'normal',
      options: [
        { id: quizUid('op'), text: 'Verdadeiro', isCorrect: true },
        { id: quizUid('op'), text: 'Falso', isCorrect: false },
      ],
    };
  }

  return {
    id: quizUid('qn'),
    type: 'multiple_choice',
    prompt: '',
    timeLimit: 20,
    pointsMode: 'normal',
    options: [
      { id: quizUid('op'), text: '', isCorrect: true },
      { id: quizUid('op'), text: '', isCorrect: false },
      { id: quizUid('op'), text: '', isCorrect: false },
      { id: quizUid('op'), text: '', isCorrect: false },
    ],
  };
}

export function createEmptyQuiz(): Quiz {
  const now = Date.now();
  return {
    id: quizUid('quiz'),
    title: '',
    description: '',
    category: 'Geral',
    color: QUIZ_COLORS[0],
    icon: QUIZ_ICONS[0],
    scoring: { ...DEFAULT_SCORING_CONFIG },
    questions: [createEmptyQuestion('multiple_choice')],
    createdAt: now,
    updatedAt: now,
  };
}

export function cloneQuestion(q: QuizQuestion): QuizQuestion {
  return {
    ...q,
    id: quizUid('qn'),
    options: q.options.map((o) => ({ ...o, id: quizUid('op') })),
  };
}

export function cloneQuiz(quiz: Quiz): Quiz {
  const now = Date.now();
  return {
    ...quiz,
    id: quizUid('quiz'),
    title: `${quiz.title} (Cópia)`,
    createdAt: now,
    updatedAt: now,
    questions: quiz.questions.map(cloneQuestion),
  };
}

export function validateQuestion(q: QuizQuestion): string[] {
  const errors: string[] = [];
  if (!q.prompt.trim()) {
    errors.push('Digite o enunciado da pergunta.');
  }
  if (q.options.length < 2) {
    errors.push('Adicione pelo menos 2 alternativas.');
  }
  const emptyOpts = q.options.filter((o) => !o.text.trim()).length;
  if (emptyOpts > 0) {
    errors.push(`Preencha o texto de todas as alternativas (${emptyOpts} em branco).`);
  }
  if (!q.options.some((o) => o.isCorrect)) {
    errors.push('Marque pelo menos 1 alternativa como correta.');
  }
  return errors;
}

export interface QuizValidationResult {
  valid: boolean;
  titleError?: string;
  questionErrors: Record<number, string[]>;
  totalIssues: number;
}

export function validateQuiz(quiz: Quiz): QuizValidationResult {
  const titleError = !quiz.title.trim() ? 'Informe um título para o questionário.' : undefined;
  const questionErrors: Record<number, string[]> = {};
  let totalIssues = titleError ? 1 : 0;

  quiz.questions.forEach((q, idx) => {
    const errs = validateQuestion(q);
    if (errs.length > 0) {
      questionErrors[idx] = errs;
      totalIssues += errs.length;
    }
  });

  if (quiz.questions.length === 0) {
    totalIssues += 1;
  }

  return {
    valid: totalIssues === 0,
    titleError,
    questionErrors,
    totalIssues,
  };
}

export function estimateQuizDurationSeconds(quiz: Quiz): number {
  return quiz.questions.reduce((sum, q) => sum + q.timeLimit, 0);
}

export function parseQuizImportJson(rawJson: string): { ok: true; quizzes: unknown[] } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'O arquivo selecionado não é um JSON válido.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Formato de arquivo inválido.' };
  }

  if (Array.isArray(parsed)) {
    return parsed.length > 0
      ? { ok: true, quizzes: parsed }
      : { ok: false, error: 'A lista de questionários está vazia.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.quizzes)) {
    return obj.quizzes.length > 0
      ? { ok: true, quizzes: obj.quizzes }
      : { ok: false, error: 'Nenhum questionário encontrado no arquivo.' };
  }

  if (obj.quiz && typeof obj.quiz === 'object') {
    return { ok: true, quizzes: [obj.quiz] };
  }

  if (typeof obj.title === 'string' && Array.isArray(obj.questions)) {
    return { ok: true, quizzes: [obj] };
  }

  return { ok: false, error: 'Arquivo não reconhecido como questionário do Ranking da Turma.' };
}
