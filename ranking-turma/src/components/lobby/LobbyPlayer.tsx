import { motion } from 'framer-motion';
import { LogOut, Wifi, WifiOff, Sparkles, CheckCircle2 } from 'lucide-react';
import type {
  Participant,
  PlayerQuestionFeedback,
  QuizPublicState,
  QuizSummary,
} from '../../types/lobby';
import { QuizPlayerStage } from '../quiz/QuizPlayerStage';
import { Avatar, Shapes } from '../../ui';

interface LobbyPlayerProps {
  participant: Participant;
  pin: string;
  connected: boolean;
  roomStatus: 'IDLE' | 'WAITING' | 'STARTED' | 'ENDED';
  selectedQuiz?: QuizSummary | null;
  quizState?: QuizPublicState | null;
  clockOffsetMs?: number;
  hasAnsweredCurrent?: boolean;
  selectedOptionId?: string | null;
  submittingAnswer?: boolean;
  playerFeedback?: PlayerQuestionFeedback | null;
  error?: string | null;
  onAnswer?: (optionId: string) => void;
  onLeave: () => void;
}

export function LobbyPlayer({
  participant,
  pin,
  connected,
  roomStatus,
  selectedQuiz,
  quizState,
  clockOffsetMs = 0,
  hasAnsweredCurrent = false,
  selectedOptionId = null,
  submittingAnswer = false,
  playerFeedback = null,
  error = null,
  onAnswer,
  onLeave,
}: LobbyPlayerProps) {
  if (quizState && roomStatus !== 'ENDED') {
    return (
      <QuizPlayerStage
        participant={participant}
        pin={pin}
        connected={connected}
        quizState={quizState}
        clockOffsetMs={clockOffsetMs}
        hasAnsweredCurrent={hasAnsweredCurrent}
        selectedOptionId={selectedOptionId}
        submittingAnswer={submittingAnswer}
        playerFeedback={playerFeedback}
        error={error}
        onAnswer={(optId) => onAnswer?.(optId)}
        onLeave={onLeave}
      />
    );
  }
  return (
    <div className="min-h-screen relative flex flex-col justify-between items-center p-6 text-center select-none overflow-hidden">
      <Shapes />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-md flex justify-between items-center pt-2">
        <div className="flex items-center gap-2 bg-white/10 backdrop-blur px-3 py-1.5 rounded-full text-sm font-semibold">
          {connected ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <Wifi className="w-4 h-4 text-emerald-300" />
              <span className="text-white/90">Conectado</span>
            </>
          ) : (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <WifiOff className="w-4 h-4 text-rose-300" />
              <span className="text-rose-200">Reconectando...</span>
            </>
          )}
        </div>

        <button
          onClick={onLeave}
          className="btn3d bg-white/15 hover:bg-white/20 text-white/90 px-3 py-1.5 text-sm flex items-center gap-1.5 transition"
          title="Sair da sala"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 w-full max-w-sm my-auto flex flex-col items-center py-6">
        {/* Avatar Presentation with Spring Animation */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15, stiffness: 200 }}
          className="relative mb-6"
        >
          <motion.div
            animate={{
              y: [0, -8, 0],
            }}
            transition={{
              duration: 3,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <Avatar id={participant.avatar} size={130} className="shadow-2xl ring-4 ring-white/40" />
          </motion.div>
          <div className="absolute -bottom-2 -right-2 bg-yellow-400 text-[#2b0a5e] p-2 rounded-full shadow-lg">
            <Sparkles className="w-5 h-5 fill-current" />
          </div>
        </motion.div>

        {/* Nickname & Pin Badge */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="space-y-1 mb-6"
        >
          <p className="text-white/70 text-xs uppercase font-extrabold tracking-widest">
            Seu apelido nesta atividade
          </p>
          <h2 className="text-3xl sm:text-4xl font-black text-white drop-shadow-md tracking-tight">
            {participant.nickname}
          </h2>
          <div className="inline-block bg-white/15 px-3 py-1 rounded-full text-xs font-bold text-yellow-300 tracking-wider">
            SALA PIN: <span className="font-mono text-white font-black tracking-widest">{pin}</span>
          </div>
        </motion.div>

        {/* Status Card based on roomStatus */}
        <motion.div
          layout
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-full bg-white text-[#2b0a5e] rounded-3xl p-6 shadow-2xl space-y-4"
        >
          {roomStatus === 'STARTED' ? (
            <div className="space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 grid place-items-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-[#26890c]">Atividade Iniciada!</h3>
              <p className="text-gray-600 font-semibold text-sm">
                Acompanhe as instruções e o ranking no telão da sala de aula!
              </p>
            </div>
          ) : roomStatus === 'ENDED' ? (
            <div className="space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-600 grid place-items-center">
                <LogOut className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-rose-600">Sala Encerrada</h3>
              <p className="text-gray-600 font-semibold text-sm">
                O professor encerrou esta sala de espera.
              </p>
              <button
                onClick={onLeave}
                className="btn3d w-full bg-[#46178f] text-white py-3 text-base"
              >
                Voltar ao Início
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative flex justify-center items-center py-2">
                <span className="relative flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#1368ce] opacity-75" />
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-[#1368ce]" />
                </span>
              </div>
              <h3 className="text-2xl font-black text-[#2b0a5e]">Você está dentro!</h3>
              <p className="text-gray-600 font-semibold text-sm leading-relaxed">
                Aguarde o professor iniciar a atividade. Seu nome já está visível na tela!
              </p>
              {selectedQuiz && (
                <div className="bg-[#46178f]/10 text-[#46178f] rounded-2xl px-3.5 py-2.5 text-xs font-extrabold">
                  Próximo Quiz: {selectedQuiz.icon} {selectedQuiz.title} ({selectedQuiz.questionCount} perguntas)
                </div>
              )}
            </div>
          )}
        </motion.div>
      </main>

      {/* Footer Info */}
      <footer className="relative z-10 text-white/50 text-xs font-semibold pb-2">
        🏆 Ranking da Turma — Sala ao Vivo
      </footer>
    </div>
  );
}

