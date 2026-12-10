// ─────────────────────────────────────────────────────────────────────────────
// quizEngine.ts — Motor autoritativo de Quiz ao Vivo (Socket.IO)
// Gerencia máquina de estados, timers, respostas, pontuação por velocidade,
// bônus de streak e geração do Relatório Final completo
// ─────────────────────────────────────────────────────────────────────────────

import type { Server } from 'socket.io';
import {
  DEFAULT_SCORING_CONFIG,
  type Quiz,
  type QuizQuestion,
  type QuizScoringConfig,
} from '../storage/quizStore.js';
import type {
  ClientToServerEvents,
  LivePlayerStanding,
  PlayerQuestionFeedback,
  QuizFinalReport,
  QuizPhase,
  QuizPublicState,
  QuizQuestionReport,
  QuizSummary,
  Room,
  ServerToClientEvents,
  SocketData,
} from '../rooms/roomTypes.js';
import { getRoom } from '../rooms/roomManager.js';

type AppServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const INTRO_DURATION_MS = 3000;
const EARLY_FINISH_DELAY_MS = 450;

interface PlayerAnswerRecord {
  optionId: string;
  answeredAt: number;
  responseTimeMs: number;
  isCorrect: boolean;
  pointsEarned: number;
  speedPoints: number;
  streakBonus: number;
}

interface PlayerStats {
  score: number;
  lastDelta: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  totalAnswered: number;
  totalResponseTimeMs: number;
}

interface LiveQuizSession {
  pin: string;
  quiz: Quiz;
  phase: QuizPhase;
  questionIndex: number;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  finishedAt: number | null;
  answersByQuestion: Map<number, Map<string, PlayerAnswerRecord>>;
  stats: Map<string, PlayerStats>;
  timer: NodeJS.Timeout | null;
}

const sessions = new Map<string, LiveQuizSession>();
const selectedQuizzes = new Map<string, Quiz>();

/**
 * Fórmula autoritativa de pontuação dinâmica baseada na velocidade:
 * P = round(B * (0.5 + 0.5 * (tr / tt))) + bônus de sequência (streak).
 */
export function calculateQuestionScore(params: {
  basePoints: number;
  totalTimeMs: number;
  responseTimeMs: number;
  isCorrect: boolean;
  nextStreak: number;
  scoring?: Partial<QuizScoringConfig>;
}): { speedPoints: number; streakBonus: number; pointsEarned: number } {
  const { basePoints, totalTimeMs, responseTimeMs, isCorrect, nextStreak } = params;
  if (!isCorrect || basePoints <= 0) {
    return { speedPoints: 0, streakBonus: 0, pointsEarned: 0 };
  }

  const cfg: QuizScoringConfig = { ...DEFAULT_SCORING_CONFIG, ...(params.scoring ?? {}) };
  const safeTotalMs = Math.max(1000, totalTimeMs);
  const clampedElapsedMs = Math.max(0, Math.min(safeTotalMs, responseTimeMs));
  const remainingRatio = Math.max(0, Math.min(1, (safeTotalMs - clampedElapsedMs) / safeTotalMs));

  const speedPoints = cfg.speedBonusEnabled
    ? Math.round(basePoints * (0.5 + 0.5 * remainingRatio))
    : basePoints;

  const streakBonus =
    cfg.streakBonusEnabled && nextStreak >= 2
      ? Math.min(cfg.streakMaxBonus, (nextStreak - 1) * cfg.streakStep)
      : 0;

  return {
    speedPoints,
    streakBonus,
    pointsEarned: speedPoints + streakBonus,
  };
}

export function classifyPerformance(pct: number): string {
  if (pct >= 85) return 'Excelente';
  if (pct >= 70) return 'Muito Bom';
  if (pct >= 55) return 'Bom';
  if (pct >= 40) return 'Regular';
  return 'Precisa de Reforço';
}

export function toQuizSummary(quiz: Quiz): QuizSummary {
  return {
    id: quiz.id,
    title: quiz.title,
    category: quiz.category,
    color: quiz.color,
    icon: quiz.icon,
    questionCount: quiz.questions.length,
  };
}

export function setRoomSelectedQuiz(pin: string, quiz: Quiz | null): void {
  if (quiz) {
    selectedQuizzes.set(pin, quiz);
  } else {
    selectedQuizzes.delete(pin);
  }
}

export function getRoomSelectedQuiz(pin: string): Quiz | null {
  return selectedQuizzes.get(pin) ?? null;
}

export function getLiveQuizSession(pin: string): LiveQuizSession | undefined {
  return sessions.get(pin);
}

export function clearQuizForRoom(pin: string): void {
  const session = sessions.get(pin);
  if (session?.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
  sessions.delete(pin);
  selectedQuizzes.delete(pin);
}

function getQuestionBasePoints(quiz: Quiz, question: QuizQuestion): number {
  const base = quiz.scoring?.basePoints ?? DEFAULT_SCORING_CONFIG.basePoints;
  if (question.pointsMode === 'double') return base * 2;
  if (question.pointsMode === 'none') return 0;
  return base;
}

function ensurePlayerStats(session: LiveQuizSession, participantId: string): PlayerStats {
  let st = session.stats.get(participantId);
  if (!st) {
    st = {
      score: 0,
      lastDelta: 0,
      streak: 0,
      bestStreak: 0,
      correctCount: 0,
      totalAnswered: 0,
      totalResponseTimeMs: 0,
    };
    session.stats.set(participantId, st);
  }
  return st;
}

function buildStandings(room: Room, session: LiveQuizSession): LivePlayerStanding[] {
  const list = room.participants.map((p) => {
    const st = ensurePlayerStats(session, p.id);
    return {
      participantId: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      ...(p.linkedStudentId ? { linkedStudentId: p.linkedStudentId } : {}),
      connected: p.connected,
      score: st.score,
      lastDelta: st.lastDelta,
      streak: st.streak,
      bestStreak: st.bestStreak,
      correctCount: st.correctCount,
      totalAnswered: st.totalAnswered,
      averageResponseTimeMs:
        st.totalAnswered > 0 ? Math.round(st.totalResponseTimeMs / st.totalAnswered) : null,
      rank: 1,
    };
  });

  list.sort(
    (a, b) =>
      b.score - a.score ||
      b.correctCount - a.correctCount ||
      a.nickname.localeCompare(b.nickname, 'pt-BR')
  );

  let lastScore: number | null = null;
  let lastRank = 1;
  return list.map((item, idx) => {
    if (lastScore === null || item.score !== lastScore) {
      lastRank = idx + 1;
      lastScore = item.score;
    }
    return { ...item, rank: lastRank };
  });
}

export function buildQuizFinalReport(pin: string): QuizFinalReport | null {
  const session = sessions.get(pin);
  const room = getRoom(pin);
  if (!session || !room) return null;

  const standings = buildStandings(room, session);
  const totalParticipants = room.participants.length;
  const totalQuestions = session.quiz.questions.length;
  const participantById = new Map(room.participants.map((p) => [p.id, p]));

  let totalCorrectAnswers = 0;
  let totalWrongAnswers = 0;
  let totalOpportunities = 0;

  let fastestCorrect: QuizFinalReport['fastestResponder'] = null;
  let fastestAny: QuizFinalReport['fastestResponder'] = null;

  const questionReports: QuizQuestionReport[] = session.quiz.questions.map((question, qIdx) => {
    const answersMap = session.answersByQuestion.get(qIdx) ?? new Map<string, PlayerAnswerRecord>();
    const counts = new Map<string, number>();
    for (const opt of question.options) {
      counts.set(opt.id, 0);
    }

    let correctCount = 0;
    let wrongCount = 0;
    let sumResponseMs = 0;
    let answeredCount = 0;

    for (const [participantId, rec] of answersMap.entries()) {
      answeredCount += 1;
      sumResponseMs += rec.responseTimeMs;
      counts.set(rec.optionId, (counts.get(rec.optionId) ?? 0) + 1);

      if (rec.isCorrect) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }

      const participant = participantById.get(participantId);
      if (participant) {
        const candidate = {
          participantId,
          nickname: participant.nickname,
          avatar: participant.avatar,
          responseTimeMs: rec.responseTimeMs,
          questionIndex: qIdx,
          isCorrect: rec.isCorrect,
        };
        if (rec.isCorrect && (!fastestCorrect || rec.responseTimeMs < fastestCorrect.responseTimeMs)) {
          fastestCorrect = candidate;
        }
        if (!fastestAny || rec.responseTimeMs < fastestAny.responseTimeMs) {
          fastestAny = candidate;
        }
      }
    }

    const unansweredCount = Math.max(0, totalParticipants - answeredCount);
    const questionTotalWrong = wrongCount + unansweredCount;
    const denominator = Math.max(1, totalParticipants);
    const accuracyPct = totalParticipants > 0 ? Math.round((correctCount / denominator) * 100) : 0;

    totalCorrectAnswers += correctCount;
    totalWrongAnswers += questionTotalWrong;
    totalOpportunities += totalParticipants;

    const optionBreakdown = question.options.map((opt) => {
      const count = counts.get(opt.id) ?? 0;
      const percentage = answeredCount > 0 ? Math.round((count / answeredCount) * 100) : 0;
      return {
        id: opt.id,
        text: opt.text,
        count,
        percentage,
        isCorrect: opt.isCorrect,
      };
    });

    return {
      questionIndex: qIdx,
      questionId: question.id,
      prompt: question.prompt,
      type: question.type,
      timeLimit: question.timeLimit,
      correctOptionTexts: question.options.filter((o) => o.isCorrect).map((o) => o.text),
      correctCount,
      wrongCount,
      unansweredCount,
      totalParticipants,
      accuracyPct,
      averageResponseTimeMs: answeredCount > 0 ? Math.round(sumResponseMs / answeredCount) : null,
      optionBreakdown,
    };
  });

  const accuracyRate =
    totalOpportunities > 0 ? Math.round((totalCorrectAnswers / totalOpportunities) * 100) : 0;
  const errorRate = totalOpportunities > 0 ? 100 - accuracyRate : 0;

  const averageScore =
    standings.length > 0
      ? Math.round(standings.reduce((sum, s) => sum + s.score, 0) / standings.length)
      : 0;

  const top = standings[0] ?? null;

  return {
    quizId: session.quiz.id,
    quizTitle: session.quiz.title,
    quizCategory: session.quiz.category,
    quizIcon: session.quiz.icon,
    quizColor: session.quiz.color,
    pin,
    finishedAt: session.finishedAt ?? Date.now(),
    totalQuestions,
    totalParticipants,
    accuracyRate,
    errorRate,
    totalCorrectAnswers,
    totalWrongAnswers,
    averageScore,
    overallPerformancePct: accuracyRate,
    performanceLabel: classifyPerformance(accuracyRate),
    topPerformer: top
      ? {
          participantId: top.participantId,
          nickname: top.nickname,
          avatar: top.avatar,
          score: top.score,
          correctCount: top.correctCount,
        }
      : null,
    fastestResponder: fastestCorrect ?? fastestAny,
    questionReports,
    standings,
  };
}

export function buildQuizPublicState(pin: string): QuizPublicState | null {
  const session = sessions.get(pin);
  const room = getRoom(pin);
  if (!session || !room) return null;

  const question = session.quiz.questions[session.questionIndex];
  const answersMap = session.answersByQuestion.get(session.questionIndex) ?? new Map<string, PlayerAnswerRecord>();
  const connectedCount = room.participants.filter((p) => p.connected).length;
  const revealCorrect = session.phase === 'RESULT';

  const optionCounts: Record<string, number> = {};
  if (question) {
    for (const opt of question.options) {
      optionCounts[opt.id] = 0;
    }
    for (const ans of answersMap.values()) {
      if (optionCounts[ans.optionId] !== undefined) {
        optionCounts[ans.optionId] += 1;
      }
    }
  }

  const standings = buildStandings(room, session);
  const report = session.phase === 'PODIUM' ? buildQuizFinalReport(pin) ?? undefined : undefined;

  return {
    quiz: toQuizSummary(session.quiz),
    phase: session.phase,
    questionIndex: session.questionIndex,
    totalQuestions: session.quiz.questions.length,
    phaseStartedAt: session.phaseStartedAt,
    phaseEndsAt: session.phaseEndsAt,
    serverNow: Date.now(),
    answeredCount: answersMap.size,
    totalConnected: connectedCount,
    question: question
      ? {
          id: question.id,
          type: question.type,
          prompt: question.prompt,
          timeLimit: question.timeLimit,
          pointsMode: question.pointsMode,
          imageUrl: question.imageUrl,
          options: question.options.map((o) => ({ id: o.id, text: o.text })),
        }
      : null,
    correctOptionIds:
      revealCorrect && question
        ? question.options.filter((o) => o.isCorrect).map((o) => o.id)
        : undefined,
    optionCounts: revealCorrect ? optionCounts : undefined,
    explanation: revealCorrect && question ? question.explanation : undefined,
    standings:
      session.phase === 'LEADERBOARD' || session.phase === 'PODIUM' || session.phase === 'RESULT'
        ? standings
        : undefined,
    report,
  };
}

export function buildPlayerFeedback(pin: string, participantId: string): PlayerQuestionFeedback | null {
  const session = sessions.get(pin);
  const room = getRoom(pin);
  if (!session || !room) return null;

  const standings = buildStandings(room, session);
  const myIndex = standings.findIndex((s) => s.participantId === participantId);
  if (myIndex === -1) return null;

  const me = standings[myIndex];
  const above = myIndex > 0 ? standings[myIndex - 1] : null;
  const answersMap = session.answersByQuestion.get(session.questionIndex);
  const myAnswer = answersMap?.get(participantId);
  const question = session.quiz.questions[session.questionIndex];

  return {
    questionIndex: session.questionIndex,
    answered: Boolean(myAnswer),
    selectedOptionId: myAnswer?.optionId ?? null,
    isCorrect: Boolean(myAnswer?.isCorrect),
    pointsEarned: myAnswer?.pointsEarned ?? 0,
    speedPoints: myAnswer?.speedPoints ?? 0,
    streakBonus: myAnswer?.streakBonus ?? 0,
    totalScore: me.score,
    streak: me.streak,
    rank: me.rank,
    totalPlayers: standings.length,
    pointsBehindLeader: above ? Math.max(0, above.score - me.score) : 0,
    playerAheadName: above ? above.nickname : null,
    explanation: session.phase === 'RESULT' ? question?.explanation : undefined,
  };
}

function broadcastQuizState(io: AppServer, pin: string): void {
  const state = buildQuizPublicState(pin);
  if (!state) return;
  io.to(pin).emit('quiz:state', state);
}

function clearSessionTimer(session: LiveQuizSession): void {
  if (session.timer) {
    clearTimeout(session.timer);
    session.timer = null;
  }
}

function enterIntroPhase(io: AppServer, session: LiveQuizSession, questionIndex: number): void {
  clearSessionTimer(session);
  const now = Date.now();
  session.phase = 'INTRO';
  session.questionIndex = questionIndex;
  session.phaseStartedAt = now;
  session.phaseEndsAt = now + INTRO_DURATION_MS;
  session.answersByQuestion.set(questionIndex, new Map());

  for (const st of session.stats.values()) {
    st.lastDelta = 0;
  }

  broadcastQuizState(io, session.pin);

  session.timer = setTimeout(() => {
    enterActivePhase(io, session);
  }, INTRO_DURATION_MS);
}

function enterActivePhase(io: AppServer, session: LiveQuizSession): void {
  clearSessionTimer(session);
  const question = session.quiz.questions[session.questionIndex];
  if (!question) {
    enterPodiumPhase(io, session);
    return;
  }

  const now = Date.now();
  const durationMs = question.timeLimit * 1000;
  session.phase = 'ACTIVE';
  session.phaseStartedAt = now;
  session.phaseEndsAt = now + durationMs;

  broadcastQuizState(io, session.pin);

  session.timer = setTimeout(() => {
    enterResultPhase(io, session);
  }, durationMs);
}

function enterResultPhase(io: AppServer, session: LiveQuizSession): void {
  clearSessionTimer(session);
  const room = getRoom(session.pin);
  if (!room) return;

  const answersMap = session.answersByQuestion.get(session.questionIndex) ?? new Map<string, PlayerAnswerRecord>();

  for (const p of room.participants) {
    const st = ensurePlayerStats(session, p.id);
    if (!answersMap.has(p.id)) {
      st.streak = 0;
      st.lastDelta = 0;
    }
  }

  session.phase = 'RESULT';
  session.phaseStartedAt = Date.now();
  session.phaseEndsAt = null;

  broadcastQuizState(io, session.pin);

  for (const p of room.participants) {
    if (!p.connected) continue;
    const feedback = buildPlayerFeedback(session.pin, p.id);
    if (feedback) {
      io.to(p.socketId).emit('quiz:player-feedback', feedback);
    }
  }
}

function enterLeaderboardPhase(io: AppServer, session: LiveQuizSession): void {
  clearSessionTimer(session);
  session.phase = 'LEADERBOARD';
  session.phaseStartedAt = Date.now();
  session.phaseEndsAt = null;
  broadcastQuizState(io, session.pin);
}

function enterPodiumPhase(io: AppServer, session: LiveQuizSession): void {
  clearSessionTimer(session);
  const now = Date.now();
  session.phase = 'PODIUM';
  session.phaseStartedAt = now;
  session.phaseEndsAt = null;
  session.finishedAt = now;
  broadcastQuizState(io, session.pin);
}

// ─── API pública usada pelos handlers Socket.IO ───────────────────────────────

export function startQuizForRoom(io: AppServer, pin: string): boolean {
  const quiz = selectedQuizzes.get(pin);
  const room = getRoom(pin);
  if (!quiz || !room || quiz.questions.length === 0) return false;

  const session: LiveQuizSession = {
    pin,
    quiz,
    phase: 'INTRO',
    questionIndex: 0,
    phaseStartedAt: Date.now(),
    phaseEndsAt: null,
    finishedAt: null,
    answersByQuestion: new Map(),
    stats: new Map(),
    timer: null,
  };

  for (const p of room.participants) {
    ensurePlayerStats(session, p.id);
  }

  sessions.set(pin, session);
  enterIntroPhase(io, session, 0);
  return true;
}

export function submitPlayerAnswer(
  io: AppServer,
  pin: string,
  participantId: string,
  optionId: string,
  socketId?: string
): { ok: true } | { ok: false; error: string } {
  const session = sessions.get(pin);
  const room = getRoom(pin);
  if (!session || !room) return { ok: false, error: 'Nenhum quiz ativo nesta sala.' };
  if (session.phase !== 'ACTIVE') return { ok: false, error: 'O tempo para responder esta pergunta já encerrou.' };

  const participant = room.participants.find((p) => p.id === participantId);
  if (!participant) {
    return { ok: false, error: 'Participante não pertence a esta sala.' };
  }
  if (socketId && participant.socketId !== socketId) {
    return { ok: false, error: 'Sessão de participante não autorizada.' };
  }

  const question = session.quiz.questions[session.questionIndex];
  if (!question) return { ok: false, error: 'Pergunta inválida.' };

  const option = question.options.find((o) => o.id === optionId);
  if (!option) return { ok: false, error: 'Alternativa inválida.' };

  let answersMap = session.answersByQuestion.get(session.questionIndex);
  if (!answersMap) {
    answersMap = new Map();
    session.answersByQuestion.set(session.questionIndex, answersMap);
  }

  if (answersMap.has(participantId)) {
    return { ok: false, error: 'Você já respondeu esta pergunta.' };
  }

  const now = Date.now();
  const totalMs = Math.max(1000, question.timeLimit * 1000);
  const responseTimeMs = Math.max(0, Math.min(totalMs, now - session.phaseStartedAt));

  const basePoints = getQuestionBasePoints(session.quiz, question);
  const st = ensurePlayerStats(session, participantId);
  st.totalAnswered += 1;
  st.totalResponseTimeMs += responseTimeMs;

  const nextStreak = option.isCorrect ? st.streak + 1 : 0;
  const calc = calculateQuestionScore({
    basePoints,
    totalTimeMs: totalMs,
    responseTimeMs,
    isCorrect: option.isCorrect,
    nextStreak,
    scoring: session.quiz.scoring,
  });

  if (option.isCorrect) {
    st.correctCount += 1;
    st.streak = nextStreak;
    if (st.streak > st.bestStreak) st.bestStreak = st.streak;
    st.score += calc.pointsEarned;
    st.lastDelta = calc.pointsEarned;
  } else {
    st.streak = 0;
    st.lastDelta = 0;
  }

  answersMap.set(participantId, {
    optionId,
    answeredAt: now,
    responseTimeMs,
    isCorrect: option.isCorrect,
    pointsEarned: calc.pointsEarned,
    speedPoints: calc.speedPoints,
    streakBonus: calc.streakBonus,
  });

  const connectedParticipants = room.participants.filter((p) => p.connected);
  io.to(pin).emit('quiz:answer-count', {
    answeredCount: answersMap.size,
    totalConnected: connectedParticipants.length,
  });

  const allConnectedAnswered =
    connectedParticipants.length > 0 &&
    connectedParticipants.every((p) => answersMap!.has(p.id));

  if (allConnectedAnswered) {
    clearSessionTimer(session);
    session.timer = setTimeout(() => {
      if (session.phase === 'ACTIVE') {
        enterResultPhase(io, session);
      }
    }, EARLY_FINISH_DELAY_MS);
  }

  return { ok: true };
}

export function advanceQuizPhase(io: AppServer, pin: string): { ok: true } | { ok: false; error: string } {
  const session = sessions.get(pin);
  if (!session) return { ok: false, error: 'Nenhum quiz ativo nesta sala.' };

  const isLastQuestion = session.questionIndex >= session.quiz.questions.length - 1;

  if (session.phase === 'INTRO') {
    enterActivePhase(io, session);
    return { ok: true };
  }

  if (session.phase === 'ACTIVE') {
    enterResultPhase(io, session);
    return { ok: true };
  }

  if (session.phase === 'RESULT') {
    if (isLastQuestion) {
      enterPodiumPhase(io, session);
    } else {
      enterLeaderboardPhase(io, session);
    }
    return { ok: true };
  }

  if (session.phase === 'LEADERBOARD') {
    if (isLastQuestion) {
      enterPodiumPhase(io, session);
    } else {
      enterIntroPhase(io, session, session.questionIndex + 1);
    }
    return { ok: true };
  }

  return { ok: false, error: 'O quiz já chegou ao pódio final.' };
}

export function hasParticipantAnsweredCurrentQuestion(pin: string, participantId: string): boolean {
  const session = sessions.get(pin);
  if (!session) return false;
  const answersMap = session.answersByQuestion.get(session.questionIndex);
  return Boolean(answersMap?.has(participantId));
}
