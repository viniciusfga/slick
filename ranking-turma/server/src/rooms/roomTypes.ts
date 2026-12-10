// ─────────────────────────────────────────────────────────────────────────────
// roomTypes.ts — Contratos TypeScript completos do sistema de salas ao vivo
// ─────────────────────────────────────────────────────────────────────────────

import type { IncomingAppState, PersistedAppState } from '../storage/stateStore.js';
import type { PointsMode, QuestionType, Quiz, TimeLimitSeconds } from '../storage/quizStore.js';

export type QuizPhase = 'INTRO' | 'ACTIVE' | 'RESULT' | 'LEADERBOARD' | 'PODIUM';

export interface QuizSummary {
  id: string;
  title: string;
  category: string;
  color: string;
  icon: string;
  questionCount: number;
}

export interface LiveQuestionPublic {
  id: string;
  type: QuestionType;
  prompt: string;
  timeLimit: TimeLimitSeconds;
  pointsMode: PointsMode;
  imageUrl?: string;
  options: Array<{ id: string; text: string }>;
}

export interface LivePlayerStanding {
  participantId: string;
  nickname: string;
  avatar: string;
  linkedStudentId?: string;
  connected: boolean;
  score: number;
  lastDelta: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  totalAnswered: number;
  averageResponseTimeMs: number | null;
  rank: number;
}

export interface QuizQuestionOptionBreakdown {
  id: string;
  text: string;
  count: number;
  percentage: number;
  isCorrect: boolean;
}

export interface QuizQuestionReport {
  questionIndex: number;
  questionId: string;
  prompt: string;
  type: QuestionType;
  timeLimit: TimeLimitSeconds;
  correctOptionTexts: string[];
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  totalParticipants: number;
  accuracyPct: number;
  averageResponseTimeMs: number | null;
  optionBreakdown: QuizQuestionOptionBreakdown[];
}

export interface QuizFinalReport {
  quizId: string;
  quizTitle: string;
  quizCategory: string;
  quizIcon: string;
  quizColor: string;
  pin: string;
  finishedAt: number;
  totalQuestions: number;
  totalParticipants: number;
  accuracyRate: number;
  errorRate: number;
  totalCorrectAnswers: number;
  totalWrongAnswers: number;
  averageScore: number;
  overallPerformancePct: number;
  performanceLabel: string;
  topPerformer: {
    participantId: string;
    nickname: string;
    avatar: string;
    score: number;
    correctCount: number;
  } | null;
  fastestResponder: {
    participantId: string;
    nickname: string;
    avatar: string;
    responseTimeMs: number;
    questionIndex: number;
    isCorrect: boolean;
  } | null;
  questionReports: QuizQuestionReport[];
  standings: LivePlayerStanding[];
}

export interface QuizPublicState {
  quiz: QuizSummary;
  phase: QuizPhase;
  questionIndex: number;
  totalQuestions: number;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  serverNow: number;
  answeredCount: number;
  totalConnected: number;
  question: LiveQuestionPublic | null;
  correctOptionIds?: string[];
  optionCounts?: Record<string, number>;
  explanation?: string;
  standings?: LivePlayerStanding[];
  report?: QuizFinalReport;
}

export interface PlayerQuestionFeedback {
  questionIndex: number;
  answered: boolean;
  selectedOptionId: string | null;
  isCorrect: boolean;
  pointsEarned: number;
  speedPoints: number;
  streakBonus: number;
  totalScore: number;
  streak: number;
  rank: number;
  totalPlayers: number;
  pointsBehindLeader: number;
  playerAheadName: string | null;
  explanation?: string;
}

export type JoinMode = 'random' | 'custom_name' | 'class_list';

export interface RoomConfig {
  joinMode: JoinMode;
  classId: string | null;
  className: string | null;
}

export interface RosterOption {
  id: string;
  name: string;
  avatar: string;
  taken: boolean;
}

export interface Participant {
  /** UUID persistente — sobrevive reconexões */
  id: string;
  nickname: string;
  /** ID do avatar (a-0…a-11, c-0…c-11, etc.) */
  avatar: string;
  /** ID do aluno cadastrado na turma (quando entrou via lista da turma) */
  linkedStudentId?: string;
  /** socket.id atual — muda a cada reconexão */
  socketId: string;
  connected: boolean;
  joinedAt: number;
}

export interface Room {
  pin: string;
  hostSocketId: string;
  hostToken: string;
  status: 'WAITING' | 'STARTED' | 'ENDED';
  joinMode: JoinMode;
  classId: string | null;
  className: string | null;
  participants: Participant[];
  createdAt: number;
  /** Expiração automática: 2 horas após criação */
  expiresAt: number;
}

// ─── Eventos: Servidor → Cliente ─────────────────────────────────────────────

export interface ServerToClientEvents {
  /** Sala criada com sucesso */
  'room:created': (data: { pin: string }) => void;
  /** Lista atualizada de participantes (enviada ao host) */
  'room:participants': (data: ParticipantPublic[]) => void;
  /** Atividade iniciada pelo professor */
  'room:started': () => void;
  /** Sala encerrada pelo professor */
  'room:ended': () => void;
  /** Erro genérico de sala */
  'room:error': (data: { message: string }) => void;
  /** Confirmação de entrada para o aluno */
  'player:joined': (data: PlayerJoinedData) => void;
  /** Erro no processo de entrada */
  'player:error': (data: { message: string; code: PlayerErrorCode }) => void;
  /** Aluno saiu da sala */
  'player:left': (data: { id: string }) => void;
  /** Status de conexão de um participante */
  'player:status': (data: { id: string; connected: boolean }) => void;
  /** Atualização em tempo real do estado de turmas/pontuações entre dispositivos */
  'state:updated': (data: { state: PersistedAppState; sourceSocketId?: string }) => void;
  /** Atualização em tempo real da biblioteca de questionários */
  'quizzes:updated': (data: { quizzes: Quiz[]; revision: number; sourceSocketId?: string }) => void;
  /** Quiz selecionado para a sala de espera */
  'room:quiz-selected': (data: { quiz: QuizSummary | null }) => void;
  /** Configuração de identificação da sala atualizada */
  'room:config-updated': (data: { config: RoomConfig }) => void;
  /** Estado completo da execução do Quiz ao Vivo */
  'quiz:state': (state: QuizPublicState) => void;
  /** Contador em tempo real de respostas recebidas na pergunta atual */
  'quiz:answer-count': (data: { answeredCount: number; totalConnected: number }) => void;
  /** Feedback individualizado enviado ao aluno ao revelar o resultado */
  'quiz:player-feedback': (feedback: PlayerQuestionFeedback) => void;
}

// ─── Eventos: Cliente → Servidor ─────────────────────────────────────────────

export interface ClientToServerEvents {
  /** Professor solicita criação de sala */
  'room:create': (
    cb: (res: AckResponse<{ pin: string; hostToken: string }>) => void
  ) => void;

  /** Professor solicita início da atividade */
  'room:start': (
    data: { pin: string; hostToken?: string },
    cb: (res: AckOk | { ok: false; error: string; code?: string }) => void
  ) => void;

  /** Professor encerra a sala */
  'room:end': (
    data: { pin: string; hostToken?: string },
    cb: (res: AckOk | { ok: false; error: string; code?: string }) => void
  ) => void;

  /** Professor reconecta / reivindica sala existente */
  'room:host-reconnect': (
    data: { pin: string; hostToken: string },
    cb: (
      res: AckResponse<{
        pin: string;
        participants: ParticipantPublic[];
        status: 'WAITING' | 'STARTED' | 'ENDED';
        config: RoomConfig;
        selectedQuiz: QuizSummary | null;
        quizState: QuizPublicState | null;
      }>
    ) => void
  ) => void;

  /** Professor configura a modalidade de entrada (apelido, nome próprio ou lista da turma) */
  'room:configure': (
    data: { pin: string; hostToken?: string; joinMode: JoinMode; classId?: string | null },
    cb?: (res: AckResponse<{ config: RoomConfig }>) => void
  ) => void;

  /** Aluno consulta o PIN antes de entrar para saber qual modalidade de identificação está ativa */
  'room:check-pin': (
    data: { pin: string },
    cb: (
      res: AckResponse<{
        pin: string;
        status: Room['status'];
        config: RoomConfig;
        selectedQuiz: QuizSummary | null;
        roster: RosterOption[];
      }>
    ) => void
  ) => void;

  /** Professor vincula ou remove um questionário da sala de espera */
  'room:select-quiz': (
    data: { pin: string; hostToken?: string; quizId: string | null },
    cb?: (res: AckResponse<{ quiz: QuizSummary | null }>) => void
  ) => void;

  /** Professor avança fase do quiz (pular tempo, ir para placar ou próxima pergunta) */
  'quiz:next': (
    data: { pin: string; hostToken?: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;

  /** Aluno solicita entrada ou reconexão na sala */
  'player:join': (
    data: { pin: string; sessionId?: string; customName?: string; studentId?: string },
    cb: (
      res: AckResponse<{
        participant: ParticipantPublic;
        pin: string;
        status: Room['status'];
        selectedQuiz: QuizSummary | null;
        quizState: QuizPublicState | null;
        hasAnsweredCurrent: boolean;
        playerFeedback: PlayerQuestionFeedback | null;
      }>
    ) => void
  ) => void;

  /** Aluno envia resposta da pergunta atual */
  'player:answer': (
    data: { pin: string; sessionId?: string; optionId: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;

  /** Aluno sai explicitamente da sala */
  'player:leave': (
    data: { pin: string; sessionId?: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;

  /** Solicita snapshot atual de turmas/pontuações do servidor */
  'state:get': (
    cb: (res: AckResponse<{ state: PersistedAppState; hasPersistedData: boolean }>) => void
  ) => void;

  /** Envia alteração de turmas/pontuações para persistir e propagar a outros dispositivos */
  'state:sync': (
    data: { state: IncomingAppState },
    cb?: (res: AckResponse<{ state: PersistedAppState }>) => void
  ) => void;

  /** Migra dados iniciais do navegador para o servidor caso o disco ainda esteja vazio */
  'state:seed': (
    data: { state: IncomingAppState },
    cb?: (res: AckResponse<{ state: PersistedAppState; seeded: boolean }>) => void
  ) => void;

  /** Solicita lista de questionários salvos no servidor */
  'quizzes:get': (
    cb: (res: AckResponse<{ quizzes: Quiz[]; revision: number }>) => void
  ) => void;

  /** Cria ou atualiza um questionário */
  'quizzes:save': (
    data: { quiz: Quiz },
    cb?: (res: AckResponse<{ quiz: Quiz; quizzes: Quiz[]; revision: number }>) => void
  ) => void;

  /** Exclui um questionário */
  'quizzes:delete': (
    data: { id: string },
    cb?: (res: AckResponse<{ quizzes: Quiz[]; revision: number }>) => void
  ) => void;

  /** Importa um ou mais questionários */
  'quizzes:import': (
    data: { quizzes: unknown[] },
    cb?: (res: AckResponse<{ importedCount: number; quizzes: Quiz[]; revision: number }>) => void
  ) => void;
}

// ─── Dados de socket interno (armazenados por socket) ────────────────────────

export interface SocketData {
  /** PIN da sala que este socket está hospedando (se for host) */
  hostPin?: string;
  /** ID persistente do participante (se for aluno) */
  participantId?: string;
  /** PIN da sala que este socket está participando (se for aluno) */
  participantPin?: string;
}

// ─── Tipos auxiliares ────────────────────────────────────────────────────────

/** Versão pública do Participant (sem socketId interno) */
export type ParticipantPublic = Omit<Participant, 'socketId'>;

export interface PlayerJoinedData {
  id: string;
  nickname: string;
  avatar: string;
  pin: string;
}

export type PlayerErrorCode =
  | 'INVALID_PIN'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_STARTED'
  | 'ROOM_ENDED'
  | 'ROOM_FULL'
  | 'NAME_REQUIRED'
  | 'INVALID_NAME'
  | 'NAME_TAKEN'
  | 'STUDENT_REQUIRED'
  | 'STUDENT_NOT_FOUND'
  | 'CONNECTION_ERROR'
  | 'RATE_LIMITED';

export type AckResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string; code?: string };

export type AckOk = { ok: true };
