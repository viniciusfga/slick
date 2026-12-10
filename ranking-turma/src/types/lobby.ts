// ─────────────────────────────────────────────────────────────────────────────
// lobby.ts — Tipos de dados e contratos de eventos do Lobby no Frontend
// ─────────────────────────────────────────────────────────────────────────────

import type { PointsMode, QuestionType, Quiz, TimeLimitSeconds } from './quiz';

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

export interface QuizHistoryEntry {
  id: string;
  classId: string;
  className: string;
  savedAt: number;
  appliedPointsToRanking: boolean;
  report: QuizFinalReport;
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
  id: string;
  nickname: string;
  avatar: string;
  linkedStudentId?: string;
  connected: boolean;
  joinedAt: number;
}

export type RoomStatus = 'WAITING' | 'STARTED' | 'ENDED';

export interface NetworkAddress {
  address: string;
  interfaceName: string;
  isVirtual: boolean;
}

export interface NetworkInfo {
  primaryIp: string | null;
  addresses: NetworkAddress[];
  publicUrl?: string | null;
}

export interface SyncStudent {
  id: string;
  name: string;
  avatar: string;
  score: number;
  hidden?: boolean;
}

export interface SyncClassRoom {
  id: string;
  name: string;
  color: string;
  icon: string;
  students: SyncStudent[];
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface IncomingAppState {
  version: 2;
  activeClassId: string;
  classes: SyncClassRoom[];
}

export interface PersistedAppState extends IncomingAppState {
  revision: number;
  updatedAt: number;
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

export interface PlayerJoinedData {
  id: string;
  nickname: string;
  avatar: string;
  pin: string;
}

export type AckOk = { ok: true };

export type AckResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string; code?: string };

export interface ServerToClientEvents {
  'room:created': (data: { pin: string }) => void;
  'room:participants': (data: Participant[]) => void;
  'room:started': () => void;
  'room:ended': () => void;
  'room:error': (data: { message: string }) => void;
  'player:joined': (data: PlayerJoinedData) => void;
  'player:error': (data: { message: string; code: PlayerErrorCode }) => void;
  'player:left': (data: { id: string }) => void;
  'player:status': (data: { id: string; connected: boolean }) => void;
  'state:updated': (data: { state: PersistedAppState; sourceSocketId?: string }) => void;
  'quizzes:updated': (data: { quizzes: Quiz[]; revision: number; sourceSocketId?: string }) => void;
  'room:quiz-selected': (data: { quiz: QuizSummary | null }) => void;
  'room:config-updated': (data: { config: RoomConfig }) => void;
  'quiz:state': (state: QuizPublicState) => void;
  'quiz:answer-count': (data: { answeredCount: number; totalConnected: number }) => void;
  'quiz:player-feedback': (feedback: PlayerQuestionFeedback) => void;
}

export interface ClientToServerEvents {
  'room:create': (cb: (res: AckResponse<{ pin: string; hostToken: string }>) => void) => void;
  'room:start': (
    data: { pin: string; hostToken?: string },
    cb: (res: AckOk | { ok: false; error: string; code?: string }) => void
  ) => void;
  'room:end': (
    data: { pin: string; hostToken?: string },
    cb: (res: AckOk | { ok: false; error: string; code?: string }) => void
  ) => void;
  'room:host-reconnect': (
    data: { pin: string; hostToken: string },
    cb: (
      res: AckResponse<{
        pin: string;
        participants: Participant[];
        status: RoomStatus;
        config: RoomConfig;
        selectedQuiz: QuizSummary | null;
        quizState: QuizPublicState | null;
      }>
    ) => void
  ) => void;
  'room:configure': (
    data: { pin: string; hostToken?: string; joinMode: JoinMode; classId?: string | null },
    cb?: (res: AckResponse<{ config: RoomConfig }>) => void
  ) => void;
  'room:check-pin': (
    data: { pin: string },
    cb: (
      res: AckResponse<{
        pin: string;
        status: RoomStatus;
        config: RoomConfig;
        selectedQuiz: QuizSummary | null;
        roster: RosterOption[];
      }>
    ) => void
  ) => void;
  'room:select-quiz': (
    data: { pin: string; hostToken?: string; quizId: string | null },
    cb?: (res: AckResponse<{ quiz: QuizSummary | null }>) => void
  ) => void;
  'quiz:next': (
    data: { pin: string; hostToken?: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;
  'player:join': (
    data: { pin: string; sessionId?: string; customName?: string; studentId?: string },
    cb: (
      res: AckResponse<{
        participant: Participant;
        pin: string;
        status: RoomStatus;
        selectedQuiz: QuizSummary | null;
        quizState: QuizPublicState | null;
        hasAnsweredCurrent: boolean;
        playerFeedback: PlayerQuestionFeedback | null;
      }>
    ) => void
  ) => void;
  'player:answer': (
    data: { pin: string; sessionId?: string; optionId: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;
  'player:leave': (
    data: { pin: string; sessionId?: string },
    cb?: (res: AckOk | { ok: false; error: string }) => void
  ) => void;
  'state:get': (
    cb: (res: AckResponse<{ state: PersistedAppState; hasPersistedData: boolean }>) => void
  ) => void;
  'state:sync': (
    data: { state: IncomingAppState },
    cb?: (res: AckResponse<{ state: PersistedAppState }>) => void
  ) => void;
  'state:seed': (
    data: { state: IncomingAppState },
    cb?: (res: AckResponse<{ state: PersistedAppState; seeded: boolean }>) => void
  ) => void;
  'quizzes:get': (
    cb: (res: AckResponse<{ quizzes: Quiz[]; revision: number }>) => void
  ) => void;
  'quizzes:save': (
    data: { quiz: Quiz },
    cb?: (res: AckResponse<{ quiz: Quiz; quizzes: Quiz[]; revision: number }>) => void
  ) => void;
  'quizzes:delete': (
    data: { id: string },
    cb?: (res: AckResponse<{ quizzes: Quiz[]; revision: number }>) => void
  ) => void;
  'quizzes:import': (
    data: { quizzes: unknown[] },
    cb?: (res: AckResponse<{ importedCount: number; quizzes: Quiz[]; revision: number }>) => void
  ) => void;
}

