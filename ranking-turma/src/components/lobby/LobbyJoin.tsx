import { useMemo, useState, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Hash,
  Loader2,
  Search,
  Sparkles,
  User,
  WifiOff,
} from 'lucide-react';
import { useLobbySocket } from '../../hooks/useLobbySocket';
import type { RoomConfig, RosterOption } from '../../types/lobby';
import { LobbyPlayer } from './LobbyPlayer';
import { Avatar, Shapes } from '../../ui';

function readPinFromHash(): string {
  try {
    const hash = window.location.hash;
    const qIndex = hash.indexOf('?');
    if (qIndex !== -1) {
      const params = new URLSearchParams(hash.slice(qIndex));
      const urlPin = params.get('pin');
      if (urlPin && /^\d{6}$/.test(urlPin)) {
        return urlPin;
      }
    }
  } catch {}
  return '';
}

interface VerifiedPinInfo {
  pin: string;
  config: RoomConfig;
  roster: RosterOption[];
}

export function LobbyJoin() {
  const {
    connected,
    loading,
    error,
    participant,
    currentPin,
    roomStatus,
    selectedQuiz,
    quizState,
    clockOffsetMs,
    hasAnsweredCurrent,
    selectedOptionId,
    submittingAnswer,
    playerFeedback,
    submitAnswer,
    checkPin,
    join,
    leave,
  } = useLobbySocket();

  const [pinInput, setPinInput] = useState(readPinFromHash);
  const [verifiedRoom, setVerifiedRoom] = useState<VerifiedPinInfo | null>(null);
  const [customName, setCustomName] = useState('');
  const [rosterSearch, setRosterSearch] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const filteredRoster = useMemo(() => {
    if (!verifiedRoom) return [];
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return verifiedRoom.roster;
    return verifiedRoom.roster.filter((item) => item.name.toLowerCase().includes(q));
  }, [verifiedRoom, rosterSearch]);

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const cleanPin = pinInput.trim();
    if (!cleanPin) {
      setLocalError('Por favor, digite o PIN.');
      return;
    }

    if (!/^\d{6}$/.test(cleanPin)) {
      setLocalError('O PIN deve ter exatamente 6 números.');
      return;
    }

    const res = await checkPin(cleanPin);
    if (!res.ok) return;

    if (res.config.joinMode === 'random') {
      join(cleanPin);
    } else {
      setVerifiedRoom({
        pin: cleanPin,
        config: res.config,
        roster: res.roster,
      });
    }
  };

  const handleCustomNameSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!verifiedRoom) return;
    setLocalError(null);

    const normalized = customName.replace(/\s+/g, ' ').trim();
    if (normalized.length < 2) {
      setLocalError('Digite seu nome com pelo menos 2 letras.');
      return;
    }
    if (normalized.length > 30) {
      setLocalError('Use no máximo 30 caracteres.');
      return;
    }
    if (!/[a-zA-ZÀ-ÿ0-9]/.test(normalized)) {
      setLocalError('Digite um nome válido com letras ou números.');
      return;
    }

    join(verifiedRoom.pin, { customName: normalized });
  };

  const handleSelectRosterStudent = (studentId: string) => {
    if (!verifiedRoom) return;
    setLocalError(null);
    join(verifiedRoom.pin, { studentId });
  };

  const handleInputChange = (val: string) => {
    const digitsOnly = val.replace(/\D/g, '').slice(0, 6);
    setPinInput(digitsOnly);
    if (localError) setLocalError(null);
  };

  const handleRefreshRoster = async () => {
    if (!verifiedRoom) return;
    const res = await checkPin(verifiedRoom.pin);
    if (res.ok) {
      setVerifiedRoom({ pin: res.pin, config: res.config, roster: res.roster });
    }
  };

  // Se o aluno já entrou e tem participante ativo, renderiza a tela de espera ou Quiz ao Vivo do jogador
  if (participant && currentPin) {
    return (
      <LobbyPlayer
        participant={participant}
        pin={currentPin}
        connected={connected}
        roomStatus={roomStatus}
        selectedQuiz={selectedQuiz}
        quizState={quizState}
        clockOffsetMs={clockOffsetMs}
        hasAnsweredCurrent={hasAnsweredCurrent}
        selectedOptionId={selectedOptionId}
        submittingAnswer={submittingAnswer}
        playerFeedback={playerFeedback}
        error={error}
        onAnswer={submitAnswer}
        onLeave={() => {
          setVerifiedRoom(null);
          setCustomName('');
          leave();
        }}
      />
    );
  }

  const activeError = localError || error;

  return (
    <div className="min-h-screen relative flex flex-col justify-between items-center p-6 text-center select-none overflow-hidden">
      <Shapes />

      {/* Header Logo */}
      <header className="relative z-10 pt-4 space-y-1">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="inline-flex items-center gap-2 bg-yellow-400 text-[#2b0a5e] px-4 py-1.5 rounded-full font-black text-xs uppercase tracking-wider shadow-lg mb-2"
        >
          <Sparkles className="w-4 h-4 fill-current" />
          Sala de Espera ao Vivo
        </motion.div>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight drop-shadow-md">
          RANKING DA TURMA
        </h1>
        <p className="text-white/80 font-bold text-sm">
          {verifiedRoom ? `Sala PIN ${verifiedRoom.pin}` : 'Entre na atividade com o PIN da sala'}
        </p>
      </header>

      {/* Main Card */}
      <main className="relative z-10 w-full max-w-sm my-auto py-6">
        <motion.div
          key={verifiedRoom ? verifiedRoom.config.joinMode : 'pin-step'}
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.22 }}
          className="bg-white text-[#2b0a5e] rounded-3xl p-6 sm:p-7 shadow-[0_12px_0_rgba(0,0,0,0.25)] space-y-5"
        >
          {/* ─── ETAPA 1: DIGITAR PIN ────────────────────────────────────────── */}
          {!verifiedRoom && (
            <form onSubmit={handlePinSubmit} className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="pin"
                  className="text-xs uppercase font-extrabold tracking-widest text-gray-500 block text-left"
                >
                  PIN DO JOGO
                </label>

                <div className="relative">
                  <input
                    id="pin"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoFocus
                    disabled={loading}
                    value={pinInput}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder="000000"
                    className="w-full bg-gray-100 focus:bg-white text-center text-4xl sm:text-5xl font-black tracking-[0.25em] py-4 rounded-2xl border-4 border-transparent focus:border-[#46178f] text-[#2b0a5e] outline-none transition-all placeholder:text-gray-300 placeholder:tracking-widest"
                  />
                  <Hash className="w-5 h-5 absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>

                <p className="text-xs text-gray-400 text-left">
                  Peça o PIN de 6 dígitos ao seu professor
                </p>
              </div>

              <AnimatePresence mode="wait">
                {activeError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold rounded-xl text-left"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
                    <span>{activeError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {!connected && (
                <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold rounded-xl text-left">
                  <WifiOff className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Conectando ao servidor... Verifique se você está no mesmo Wi-Fi da sala.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || pinInput.length !== 6 || !connected}
                className="btn3d w-full bg-[#1368ce] hover:bg-[#0f54a8] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xl py-4 flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Verificando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar</span>
                    <ArrowRight className="w-6 h-6" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ─── ETAPA 2A: NOME PRÓPRIO ──────────────────────────────────────── */}
          {verifiedRoom && verifiedRoom.config.joinMode === 'custom_name' && (
            <form onSubmit={handleCustomNameSubmit} className="space-y-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setVerifiedRoom(null);
                    setLocalError(null);
                  }}
                  className="text-xs font-extrabold text-gray-500 hover:text-[#46178f] inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" /> Trocar PIN
                </button>
                <span className="text-xs font-black bg-[#46178f]/10 text-[#46178f] px-2.5 py-1 rounded-full font-mono">
                  PIN {verifiedRoom.pin}
                </span>
              </div>

              <div className="space-y-2 text-left">
                <label
                  htmlFor="student-name"
                  className="text-xs uppercase font-extrabold tracking-widest text-gray-500 block"
                >
                  SEU NOME OU APELIDO
                </label>
                <div className="relative">
                  <input
                    id="student-name"
                    type="text"
                    maxLength={30}
                    autoFocus
                    disabled={loading}
                    value={customName}
                    onChange={(e) => {
                      setCustomName(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder="Ex: Ana Clara"
                    className="w-full bg-gray-100 focus:bg-white text-xl font-black py-3.5 pl-4 pr-10 rounded-2xl border-4 border-transparent focus:border-[#46178f] text-[#2b0a5e] outline-none transition"
                  />
                  <User className="w-5 h-5 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
                <p className="text-xs text-gray-400 font-semibold">
                  Seu nome aparecerá no telão e no ranking do quiz (2 a 30 caracteres).
                </p>
              </div>

              {activeError && (
                <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold rounded-xl text-left">
                  <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
                  <span>{activeError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || customName.trim().length < 2 || !connected}
                className="btn3d w-full bg-[#26890c] hover:bg-[#1f6f0a] disabled:opacity-40 text-white text-xl py-4 flex items-center justify-center gap-2 transition"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Entrando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar na Sala</span>
                    <ArrowRight className="w-6 h-6" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ─── ETAPA 2B: LISTA DA TURMA ────────────────────────────────────── */}
          {verifiedRoom && verifiedRoom.config.joinMode === 'class_list' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setVerifiedRoom(null);
                    setLocalError(null);
                    setRosterSearch('');
                  }}
                  className="text-xs font-extrabold text-gray-500 hover:text-[#46178f] inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" /> Trocar PIN
                </button>
                <button
                  type="button"
                  onClick={handleRefreshRoster}
                  className="text-xs font-extrabold text-[#1368ce] hover:underline"
                >
                  Atualizar lista
                </button>
              </div>

              <div className="text-left space-y-1">
                <p className="text-xs font-black uppercase tracking-wider text-gray-400">
                  {verifiedRoom.config.className || 'Turma'}
                </p>
                <h2 className="text-xl font-black text-[#2b0a5e]">Selecione seu nome</h2>
              </div>

              {verifiedRoom.roster.length > 5 && (
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={rosterSearch}
                    onChange={(e) => setRosterSearch(e.target.value)}
                    placeholder="Buscar seu nome..."
                    className="w-full bg-gray-100 rounded-xl pl-9 pr-3 py-2 text-sm font-bold outline-none focus:ring-2 ring-[#46178f]"
                  />
                </div>
              )}

              {activeError && (
                <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span>{activeError}</span>
                </div>
              )}

              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {filteredRoster.length === 0 ? (
                  <p className="text-sm font-bold text-gray-400 py-6">
                    Nenhum aluno disponível encontrado.
                  </p>
                ) : (
                  filteredRoster.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      disabled={student.taken || loading}
                      onClick={() => handleSelectRosterStudent(student.id)}
                      className={`w-full rounded-2xl p-2.5 flex items-center gap-3 text-left border-2 transition ${
                        student.taken
                          ? 'bg-gray-100 border-transparent opacity-55 cursor-not-allowed'
                          : 'bg-white border-gray-100 hover:border-[#46178f] hover:bg-[#46178f]/5 active:scale-[0.98]'
                      }`}
                    >
                      <Avatar id={student.avatar} size={40} />
                      <span className="flex-1 font-black text-base text-[#2b0a5e] truncate">
                        {student.name}
                      </span>
                      {student.taken ? (
                        <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> Já entrou
                        </span>
                      ) : (
                        <ArrowRight className="w-4 h-4 text-[#46178f] shrink-0" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-white/60 text-xs font-semibold pb-2">
        <a href="#/" className="hover:text-white underline transition">
          Painel do Professor
        </a>
      </footer>
    </div>
  );
}
