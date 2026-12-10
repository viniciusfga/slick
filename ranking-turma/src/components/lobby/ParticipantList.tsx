import { motion, AnimatePresence } from 'framer-motion';
import { Users, WifiOff } from 'lucide-react';
import type { Participant } from '../../types/lobby';
import { Avatar } from '../../ui';

interface ParticipantListProps {
  participants: Participant[];
}

export function ParticipantList({ participants }: ParticipantListProps) {
  if (participants.length === 0) {
    return (
      <div className="bg-white/10 backdrop-blur-md rounded-3xl p-10 text-center border-2 border-dashed border-white/20 flex flex-col items-center justify-center space-y-4 min-h-[220px]">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="w-16 h-16 rounded-2xl bg-white/15 grid place-items-center text-yellow-300"
        >
          <Users className="w-8 h-8" />
        </motion.div>
        <div className="space-y-1">
          <p className="text-xl font-black text-white">Nenhum aluno entrou ainda</p>
          <p className="text-white/70 text-sm font-semibold max-w-sm">
            Compartilhe o PIN ou o QR Code acima para os alunos entrarem pela página{' '}
            <span className="font-mono bg-white/20 px-2 py-0.5 rounded text-white font-bold">#/entrar</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="grid gap-3.5 sm:gap-4 max-h-[54vh] overflow-y-auto px-1.5 pt-1 pb-3 scrollbar-thin"
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))' }}
    >
      <AnimatePresence mode="popLayout">
        {participants.map((p) => {
          const isConnected = p.connected !== false;
          const isLongName = p.nickname.length > 16;

          return (
            <motion.div
              key={p.id}
              layout
              initial={{ scale: 0.8, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.7, opacity: 0, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', damping: 20, stiffness: 240 }}
              className={`relative bg-white text-[#2b0a5e] rounded-2xl px-3.5 py-3 shadow-[0_5px_0_rgba(0,0,0,0.2)] flex items-center gap-3 min-w-0 transition-opacity ${
                isConnected ? 'opacity-100' : 'opacity-65 bg-gray-100'
              }`}
              title={p.nickname}
            >
              <div className="relative shrink-0">
                <Avatar id={p.avatar} size={46} />
                {!isConnected && (
                  <div
                    className="absolute -top-1 -right-1 bg-rose-500 text-white rounded-full p-0.5 shadow"
                    title="Desconectado temporariamente"
                  >
                    <WifiOff className="w-3 h-3" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 text-left flex flex-col justify-center gap-1">
                <p
                  className={`font-black leading-snug break-words line-clamp-2 ${
                    isLongName ? 'text-sm' : 'text-base'
                  }`}
                >
                  {p.nickname}
                </p>
                <p className="text-[11px] font-bold leading-none">
                  {isConnected ? (
                    <span className="text-emerald-600 font-extrabold inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <span>Pronto</span>
                    </span>
                  ) : (
                    <span className="text-rose-500 font-extrabold inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                      <span>Desconectado</span>
                    </span>
                  )}
                </p>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
