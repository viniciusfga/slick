import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  SkipForward,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import type { Store } from '../../store';
import type { QuizPublicState } from '../../types/lobby';
import { OPTION_THEMES } from '../../types/quiz';
import { AnimatedNumber, Avatar, Shapes } from '../../ui';
import { QuizReportView } from './QuizReportView';

interface QuizHostStageProps {
  pin: string;
  quizState: QuizPublicState;
  clockOffsetMs: number;
  connected: boolean;
  linkedClassId?: string | null;
  store?: Partial<Store>;
  onNext: () => void;
  onEndRoom: () => void;
}

function useServerCountdown(phaseEndsAt: number | null, clockOffsetMs: number, totalSeconds: number) {
  const [remainingMs, setRemainingMs] = useState<number>(totalSeconds * 1000);

  useEffect(() => {
    if (!phaseEndsAt) return;
    const tick = () => {
      const serverNow = Date.now() + clockOffsetMs;
      setRemainingMs(Math.max(0, phaseEndsAt - serverNow));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [phaseEndsAt, clockOffsetMs]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingMs / (totalSeconds * 1000))) : 0;
  return { remainingMs, secondsLeft, ratio };
}

export function QuizHostStage({
  pin,
  quizState,
  clockOffsetMs,
  connected,
  linkedClassId,
  store,
  onNext,
  onEndRoom,
}: QuizHostStageProps) {
  const totalSeconds =
    quizState.phase === 'INTRO' ? 3 : quizState.question?.timeLimit ?? 20;
  const { secondsLeft, ratio } = useServerCountdown(quizState.phaseEndsAt, clockOffsetMs, totalSeconds);

  const isLastQuestion = quizState.questionIndex >= quizState.totalQuestions - 1;

  return (
    <div className="min-h-screen relative p-4 md:p-8 flex flex-col justify-between overflow-x-hidden">
      <Shapes />

      {/* Top Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-11 h-11 rounded-2xl grid place-items-center text-2xl shadow-lg border-2 border-white/30 shrink-0"
            style={{ backgroundColor: quizState.quiz.color }}
          >
            {quizState.quiz.icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-yellow-300">
              <span>{quizState.quiz.title}</span>
              <span>•</span>
              <span>PIN {pin}</span>
            </div>
            <p className="text-white/80 text-sm font-bold">
              Pergunta {Math.min(quizState.questionIndex + 1, quizState.totalQuestions)} de {quizState.totalQuestions}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!connected && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#2b0a5e] text-xs font-black">
              Reconectando...
            </span>
          )}
          <button
            type="button"
            onClick={() => confirm('Encerrar o quiz ao vivo para todos os alunos?') && onEndRoom()}
            className="btn3d bg-rose-600/80 hover:bg-rose-600 text-white px-4 py-2 text-xs font-black flex items-center gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            <span>Encerrar Quiz</span>
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 max-w-6xl w-full mx-auto my-auto flex-1 flex flex-col justify-center py-2">
        {/* ─── PHASE: INTRO ─────────────────────────────────────────────────── */}
        {quizState.phase === 'INTRO' && (
          <motion.div
            key={`intro-${quizState.questionIndex}`}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center space-y-6 py-10"
          >
            <div className="inline-flex items-center gap-2 bg-yellow-400 text-[#2b0a5e] px-5 py-2 rounded-full font-black text-sm uppercase tracking-widest shadow-lg">
              <Sparkles className="w-4 h-4 fill-current" />
              <span>
                Pergunta {quizState.questionIndex + 1} de {quizState.totalQuestions}
              </span>
              {quizState.question?.pointsMode === 'double' && (
                <span className="bg-[#e21b3c] text-white px-2.5 py-0.5 rounded-full text-xs">2x PONTOS!</span>
              )}
            </div>

            <h2 className="text-4xl sm:text-6xl font-black text-white drop-shadow-lg">Preparem-se!</h2>

            <motion.div
              key={secondsLeft}
              initial={{ scale: 1.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-36 h-36 mx-auto rounded-full bg-white text-[#46178f] grid place-items-center text-7xl font-black shadow-[0_12px_0_rgba(0,0,0,0.25)]"
            >
              {Math.max(1, secondsLeft)}
            </motion.div>

            <button
              type="button"
              onClick={onNext}
              className="btn3d bg-white/15 hover:bg-white/25 text-white px-5 py-2.5 text-sm inline-flex items-center gap-2"
            >
              <SkipForward className="w-4 h-4" />
              <span>Pular contagem</span>
            </button>
          </motion.div>
        )}

        {/* ─── PHASE: ACTIVE ────────────────────────────────────────────────── */}
        {quizState.phase === 'ACTIVE' && quizState.question && (
          <div className="space-y-6">
            {/* Timer & Answer Counter Row */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                className={`flex items-center gap-3 px-5 py-3 rounded-2xl font-black text-3xl tabular-nums shadow-lg transition-colors ${
                  secondsLeft <= 5
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-white text-[#2b0a5e]'
                }`}
              >
                <Clock className="w-7 h-7" />
                <span>{secondsLeft}s</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="bg-white/15 backdrop-blur px-5 py-3 rounded-2xl text-white flex items-center gap-2.5 font-black text-xl border border-white/20">
                  <Users className="w-6 h-6 text-yellow-300" />
                  <span>
                    {quizState.answeredCount} / {quizState.totalConnected}
                  </span>
                  <span className="text-sm font-bold text-white/75 hidden sm:inline">responderam</span>
                </div>

                <button
                  type="button"
                  onClick={onNext}
                  className="btn3d bg-yellow-400 hover:bg-yellow-300 text-[#2b0a5e] px-5 py-3 text-sm font-black flex items-center gap-2"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Encerrar Tempo</span>
                </button>
              </div>
            </div>

            {/* Smooth Countdown Bar */}
            <div className="w-full h-3.5 bg-black/25 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-100 rounded-full ${
                  secondsLeft <= 5 ? 'bg-rose-500' : 'bg-yellow-400'
                }`}
                style={{ width: `${Math.round(ratio * 100)}%` }}
              />
            </div>

            {/* Question Prompt Card */}
            <div className="bg-white text-[#2b0a5e] rounded-3xl p-6 sm:p-8 shadow-[0_10px_0_rgba(0,0,0,0.25)] text-center space-y-4">
              {quizState.question.pointsMode === 'double' && (
                <span className="inline-block bg-[#e21b3c] text-white px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider">
                  Valendo Pontos em Dobro (2.000 pts)
                </span>
              )}
              <h2 className="text-3xl sm:text-5xl font-black leading-tight">
                {quizState.question.prompt}
              </h2>
              {quizState.question.imageUrl && (
                <img
                  src={quizState.question.imageUrl}
                  alt="Imagem da pergunta"
                  className="max-h-60 mx-auto rounded-2xl object-contain border border-gray-100 shadow-sm"
                />
              )}
            </div>

            {/* 4 Colored Answer Blocks */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {quizState.question.options.map((opt, idx) => {
                const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                return (
                  <div
                    key={opt.id}
                    className={`${theme.bg} text-white rounded-2xl p-5 sm:p-6 shadow-[0_7px_0_rgba(0,0,0,0.25)] flex items-center gap-4`}
                  >
                    <span className="w-14 h-14 rounded-2xl bg-black/20 grid place-items-center text-3xl shrink-0">
                      {theme.shape}
                    </span>
                    <span className="text-2xl sm:text-3xl font-black leading-snug">{opt.text}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── PHASE: RESULT ────────────────────────────────────────────────── */}
        {quizState.phase === 'RESULT' && quizState.question && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl sm:text-3xl font-black text-white drop-shadow">
                {quizState.question.prompt}
              </h2>
              <button
                type="button"
                onClick={onNext}
                className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white px-6 py-3 text-base font-black flex items-center gap-2"
              >
                <span>{isLastQuestion ? 'Ver Pódio Final' : 'Ver Placar'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            {/* Bar Chart of Responses */}
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end min-h-[200px] pt-6">
                {quizState.question.options.map((opt, idx) => {
                  const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                  const count = quizState.optionCounts?.[opt.id] ?? 0;
                  const maxCount = Math.max(
                    1,
                    ...Object.values(quizState.optionCounts ?? { a: 1 })
                  );
                  const heightPct = count === 0 ? 12 : Math.max(20, Math.round((count / maxCount) * 100));
                  const isCorrect = quizState.correctOptionIds?.includes(opt.id);

                  return (
                    <div key={opt.id} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="flex items-center gap-1.5 text-xl font-black text-white">
                        {isCorrect && <CheckCircle2 className="w-6 h-6 text-yellow-300" />}
                        <span>{count}</span>
                      </div>
                      <motion.div
                        initial={{ height: 12 }}
                        animate={{ height: `${Math.round(heightPct * 1.4)}px` }}
                        transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                        className={`w-full rounded-t-2xl ${theme.bg} shadow-lg flex items-end justify-center pb-3 ${
                          isCorrect ? 'ring-4 ring-yellow-300' : 'opacity-65'
                        }`}
                      >
                        <span className="text-2xl text-white/90 font-black">{theme.shape}</span>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Revealed Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quizState.question.options.map((opt, idx) => {
                const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                const isCorrect = quizState.correctOptionIds?.includes(opt.id);
                return (
                  <div
                    key={opt.id}
                    className={`${theme.bg} text-white rounded-2xl p-4 flex items-center gap-3 shadow-md transition ${
                      isCorrect ? 'ring-4 ring-yellow-300 scale-[1.01]' : 'opacity-45'
                    }`}
                  >
                    <span className="w-11 h-11 rounded-xl bg-black/20 grid place-items-center text-2xl shrink-0">
                      {theme.shape}
                    </span>
                    <span className="flex-1 text-xl font-black">{opt.text}</span>
                    {isCorrect && <CheckCircle2 className="w-7 h-7 text-yellow-200 shrink-0" />}
                  </div>
                );
              })}
            </div>

            {quizState.explanation && (
              <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-[#d89e00] shrink-0 mt-0.5" />
                <p className="font-bold text-sm sm:text-base">{quizState.explanation}</p>
              </div>
            )}
          </div>
        )}

        {/* ─── PHASE: LEADERBOARD ───────────────────────────────────────────── */}
        {quizState.phase === 'LEADERBOARD' && (
          <div className="space-y-6 max-w-4xl mx-auto w-full">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Trophy className="w-9 h-9 text-yellow-300" />
                <h2 className="text-3xl sm:text-4xl font-black text-white">Placar Parcial</h2>
              </div>
              <button
                type="button"
                onClick={onNext}
                className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white px-6 py-3 text-base font-black flex items-center gap-2"
              >
                <span>Próxima Pergunta</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {(quizState.standings ?? []).slice(0, 8).map((p, idx) => (
                <motion.div
                  key={p.participantId}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-white text-[#2b0a5e] rounded-2xl p-3.5 sm:p-4 shadow-[0_6px_0_rgba(0,0,0,0.2)] flex items-center gap-4"
                >
                  <div
                    className={`w-12 h-12 rounded-xl grid place-items-center text-xl font-black shrink-0 ${
                      p.rank === 1
                        ? 'bg-yellow-400 text-[#2b0a5e]'
                        : 'bg-[#46178f] text-white'
                    }`}
                  >
                    {p.rank}º
                  </div>
                  <Avatar id={p.avatar} size={52} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xl sm:text-2xl font-black truncate">{p.nickname}</p>
                    <div className="flex items-center gap-2 text-xs font-extrabold">
                      {p.lastDelta > 0 && (
                        <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          +{p.lastDelta.toLocaleString('pt-BR')} pts
                        </span>
                      )}
                      {p.streak >= 2 && (
                        <span className="text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 fill-current" /> {p.streak} seguidos
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black tabular-nums">
                    <AnimatedNumber value={p.score} />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* ─── PHASE: PODIUM + RELATÓRIO FINAL COMPLETO ────────────────────── */}
        {quizState.phase === 'PODIUM' && quizState.report && (
          <QuizReportView
            report={quizState.report}
            store={store}
            initialClassId={linkedClassId}
            onEndRoom={onEndRoom}
          />
        )}
      </main>
    </div>
  );
}
