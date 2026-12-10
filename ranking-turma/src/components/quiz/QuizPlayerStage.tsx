import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Loader2,
  LogOut,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type {
  Participant,
  PlayerQuestionFeedback,
  QuizPublicState,
} from '../../types/lobby';
import { OPTION_THEMES } from '../../types/quiz';
import { Avatar, Shapes } from '../../ui';

interface QuizPlayerStageProps {
  participant: Participant;
  pin: string;
  connected: boolean;
  quizState: QuizPublicState;
  clockOffsetMs: number;
  hasAnsweredCurrent: boolean;
  selectedOptionId: string | null;
  submittingAnswer: boolean;
  playerFeedback: PlayerQuestionFeedback | null;
  error: string | null;
  onAnswer: (optionId: string) => void;
  onLeave: () => void;
}

function usePlayerCountdown(phaseEndsAt: number | null, clockOffsetMs: number, totalSeconds: number) {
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
  return { secondsLeft, ratio };
}

export function QuizPlayerStage({
  participant,
  pin,
  connected,
  quizState,
  clockOffsetMs,
  hasAnsweredCurrent,
  selectedOptionId,
  submittingAnswer,
  playerFeedback,
  error,
  onAnswer,
  onLeave,
}: QuizPlayerStageProps) {
  const totalSeconds =
    quizState.phase === 'INTRO' ? 3 : quizState.question?.timeLimit ?? 20;
  const { secondsLeft, ratio } = usePlayerCountdown(quizState.phaseEndsAt, clockOffsetMs, totalSeconds);

  const myStanding = quizState.standings?.find((s) => s.participantId === participant.id);

  return (
    <div className="min-h-screen relative flex flex-col justify-between p-4 sm:p-6 select-none overflow-hidden">
      <Shapes />

      {/* Top Compact Bar */}
      <header className="relative z-10 w-full max-w-lg mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar id={participant.avatar} size={38} />
          <div className="min-w-0 text-left">
            <p className="font-black text-sm text-white truncate">{participant.nickname}</p>
            <p className="text-[11px] font-bold text-white/70 flex items-center gap-1">
              {connected ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-300" />
                  <span>PIN {pin}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-rose-300" />
                  <span className="text-rose-200">Reconectando...</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {myStanding && (
            <span className="bg-yellow-400 text-[#2b0a5e] px-3 py-1 rounded-full font-black text-xs tabular-nums shadow">
              {myStanding.score.toLocaleString('pt-BR')} pts
            </span>
          )}
          <button
            type="button"
            onClick={onLeave}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-lg mx-auto my-auto py-4 flex-1 flex flex-col justify-center">
        {/* ─── INTRO ────────────────────────────────────────────────────────── */}
        {quizState.phase === 'INTRO' && (
          <motion.div
            key={`p-intro-${quizState.questionIndex}`}
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center space-y-5"
          >
            <span className="inline-flex items-center gap-1.5 bg-yellow-400 text-[#2b0a5e] px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 fill-current" />
              Pergunta {quizState.questionIndex + 1} de {quizState.totalQuestions}
            </span>
            <h2 className="text-4xl font-black text-white">Prepare-se!</h2>
            <div className="w-28 h-28 mx-auto rounded-full bg-white text-[#46178f] grid place-items-center text-6xl font-black shadow-2xl">
              {Math.max(1, secondsLeft)}
            </div>
            <p className="text-white/75 font-bold text-sm">Olhe para o telão e prepare o dedo!</p>
          </motion.div>
        )}

        {/* ─── ACTIVE (Answer Buttons OR Submitted Waiting) ─────────────────── */}
        {quizState.phase === 'ACTIVE' && quizState.question && (
          <div className="space-y-4">
            {/* Timer Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-black text-white/85">
                <span>
                  Pergunta {quizState.questionIndex + 1}/{quizState.totalQuestions}
                </span>
                <span className={`flex items-center gap-1 ${secondsLeft <= 5 ? 'text-rose-300' : 'text-yellow-300'}`}>
                  <Clock className="w-3.5 h-3.5" />
                  {secondsLeft}s
                </span>
              </div>
              <div className="w-full h-2.5 bg-black/30 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 rounded-full ${
                    secondsLeft <= 5 ? 'bg-rose-500' : 'bg-yellow-400'
                  }`}
                  style={{ width: `${Math.round(ratio * 100)}%` }}
                />
              </div>
            </div>

            {hasAnsweredCurrent ? (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="bg-white text-[#2b0a5e] rounded-3xl p-8 text-center shadow-2xl space-y-4"
              >
                <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-100 text-[#46178f] grid place-items-center">
                  <Loader2 className="w-9 h-9 animate-spin" />
                </div>
                <h3 className="text-2xl font-black">Resposta enviada!</h3>
                <p className="text-sm font-semibold text-gray-500">
                  Aguarde os colegas responderem para ver o resultado no telão.
                </p>
              </motion.div>
            ) : (
              <div className="space-y-3">
                <div className="bg-white/15 backdrop-blur rounded-2xl p-3.5 text-center border border-white/15">
                  <p className="text-white font-black text-base sm:text-lg leading-snug">
                    {quizState.question.prompt}
                  </p>
                </div>

                {error && (
                  <p className="bg-rose-500/30 border border-rose-300 text-white rounded-xl p-2.5 text-xs font-bold text-center">
                    {error}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {quizState.question.options.map((opt, idx) => {
                    const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                    const isPicked = selectedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={submittingAnswer || !connected}
                        onClick={() => onAnswer(opt.id)}
                        className={`btn3d ${theme.bg} ${theme.hover} disabled:opacity-60 text-white p-5 rounded-2xl text-left flex items-center gap-3.5 min-h-[78px] active:scale-95 transition ${
                          isPicked ? 'ring-4 ring-yellow-300' : ''
                        }`}
                      >
                        <span className="w-12 h-12 rounded-xl bg-black/20 grid place-items-center text-2xl shrink-0">
                          {theme.shape}
                        </span>
                        <span className="text-lg font-black leading-snug flex-1">{opt.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── RESULT ───────────────────────────────────────────────────────── */}
        {quizState.phase === 'RESULT' && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-4 ${
              playerFeedback?.isCorrect
                ? 'bg-emerald-500 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            <div className="w-20 h-20 mx-auto rounded-full bg-white/20 grid place-items-center">
              {playerFeedback?.isCorrect ? (
                <CheckCircle2 className="w-12 h-12" />
              ) : (
                <XCircle className="w-12 h-12" />
              )}
            </div>

            <h2 className="text-3xl font-black">
              {playerFeedback?.isCorrect
                ? 'Você acertou!'
                : playerFeedback?.answered === false
                  ? 'Tempo esgotado!'
                  : 'Não foi dessa vez!'}
            </h2>

            {playerFeedback?.isCorrect && (
              <div className="inline-block bg-black/20 rounded-2xl px-5 py-2.5 text-2xl font-black tabular-nums">
                +{playerFeedback.pointsEarned.toLocaleString('pt-BR')} pts
              </div>
            )}

            {playerFeedback && playerFeedback.streak >= 2 && (
              <div className="flex items-center justify-center gap-1.5 text-yellow-200 font-black text-sm">
                <Flame className="w-5 h-5 fill-current" />
                <span>Sequência de {playerFeedback.streak} acertos!</span>
              </div>
            )}

            {playerFeedback && (
              <div className="bg-black/15 rounded-2xl p-3.5 text-sm font-bold space-y-1">
                <p>
                  Posição atual: <strong className="text-yellow-200">{playerFeedback.rank}º lugar</strong> de{' '}
                  {playerFeedback.totalPlayers}
                </p>
                {playerFeedback.playerAheadName && playerFeedback.pointsBehindLeader > 0 && (
                  <p className="text-xs text-white/85">
                    Faltam {playerFeedback.pointsBehindLeader.toLocaleString('pt-BR')} pts para alcançar{' '}
                    {playerFeedback.playerAheadName}!
                  </p>
                )}
              </div>
            )}

            {(playerFeedback?.explanation || quizState.explanation) && (
              <p className="text-xs sm:text-sm font-semibold bg-white/15 rounded-xl p-3 text-white/95">
                {playerFeedback?.explanation || quizState.explanation}
              </p>
            )}
          </motion.div>
        )}

        {/* ─── LEADERBOARD ──────────────────────────────────────────────────── */}
        {quizState.phase === 'LEADERBOARD' && (
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-white text-[#2b0a5e] rounded-3xl p-7 text-center shadow-2xl space-y-4"
          >
            <Trophy className="w-12 h-12 mx-auto text-[#d89e00]" />
            <h2 className="text-2xl font-black">Olhe para o telão!</h2>
            {myStanding && (
              <div className="space-y-1">
                <p className="text-4xl font-black text-[#46178f]">{myStanding.rank}º lugar</p>
                <p className="text-lg font-extrabold text-gray-500 tabular-nums">
                  {myStanding.score.toLocaleString('pt-BR')} pontos
                </p>
              </div>
            )}
            <p className="text-xs font-bold text-gray-400">
              Aguardando o professor iniciar a próxima pergunta...
            </p>
          </motion.div>
        )}

        {/* ─── PODIUM ───────────────────────────────────────────────────────── */}
        {quizState.phase === 'PODIUM' && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white text-[#2b0a5e] rounded-3xl p-7 text-center shadow-2xl space-y-5"
          >
            {myStanding?.rank === 1 ? (
              <Crown className="w-16 h-16 mx-auto text-yellow-400 fill-yellow-400 shine" />
            ) : (
              <Trophy className="w-14 h-14 mx-auto text-[#46178f]" />
            )}

            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-widest text-gray-400">
                Fim do Questionário
              </p>
              <h2 className="text-4xl font-black text-[#46178f]">
                {myStanding ? `${myStanding.rank}º Lugar!` : 'Parabéns!'}
              </h2>
            </div>

            {myStanding && (
              <div className="grid grid-cols-2 gap-3 bg-gray-100 rounded-2xl p-4">
                <div>
                  <p className="text-xs font-bold text-gray-500">Pontuação</p>
                  <p className="text-2xl font-black text-[#2b0a5e] tabular-nums">
                    {myStanding.score.toLocaleString('pt-BR')}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-500">Acertos</p>
                  <p className="text-2xl font-black text-emerald-600">
                    {myStanding.correctCount}/{quizState.totalQuestions}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onLeave}
              className="btn3d w-full bg-[#46178f] hover:bg-[#371173] text-white py-3.5 text-base font-black"
            >
              Sair da Sala
            </button>
          </motion.div>
        )}
      </main>

      <footer className="relative z-10 text-center text-white/50 text-xs font-semibold pt-2">
        {quizState.quiz.icon} {quizState.quiz.title}
      </footer>
    </div>
  );
}
