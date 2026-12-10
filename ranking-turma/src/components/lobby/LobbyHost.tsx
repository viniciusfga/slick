import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  Play,
  XCircle,
  Users,
  Share2,
  Settings,
  AlertCircle,
  Loader2,
  Sparkles,
  Monitor,
  UserPlus,
  RefreshCw,
  Wifi,
  WifiOff,
  BookOpenCheck,
  Dices,
  IdCard,
  ListChecks,
} from 'lucide-react';
import type { Store, Student } from '../../store';
import type { Quiz } from '../../types/quiz';
import { useHostSocket } from '../../hooks/useHostSocket';
import { getServerBaseUrl } from '../../services/socket';
import type { JoinMode, NetworkInfo } from '../../types/lobby';
import { ParticipantList } from './ParticipantList';
import { QuizHostStage } from '../quiz/QuizHostStage';
import { Shapes } from '../../ui';

function readInitialQuizIdFromHash(): string | null {
  try {
    const hash = window.location.hash;
    const qIndex = hash.indexOf('?');
    if (qIndex === -1) return null;
    return new URLSearchParams(hash.slice(qIndex)).get('quiz');
  } catch {
    return null;
  }
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const EMPTY_QUIZZES: Quiz[] = [];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}

  // Fallback para acesso via HTTP em IP de rede local (ex: http://192.168.x.x:5173)
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function LobbyHost(store?: Partial<Store> & { quizzes?: Quiz[] }) {
  const {
    connected,
    loading,
    error,
    pin,
    participants,
    roomStatus,
    roomConfig,
    selectedQuiz,
    quizState,
    clockOffsetMs,
    configureRoom,
    selectQuiz,
    nextQuizPhase,
    start,
    end,
    retry,
  } = useHostSocket();

  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showConfirmEnd, setShowConfirmEnd] = useState(false);
  const [imported, setImported] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>(store?.activeClass?.id ?? '');
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [selectedHost, setSelectedHost] = useState<string>('');
  const autoQuizAppliedRef = useRef(false);

  const quizzes = store?.quizzes ?? EMPTY_QUIZZES;

  // Se veio de #/questionarios com #/lobby?quiz=<id>, vincula automaticamente assim que a sala existir
  useEffect(() => {
    if (autoQuizAppliedRef.current || !pin || roomStatus !== 'WAITING' || !connected) return;
    const urlQuizId = readInitialQuizIdFromHash();
    if (urlQuizId && quizzes.some((q) => q.id === urlQuizId)) {
      autoQuizAppliedRef.current = true;
      selectQuiz(urlQuizId);
    }
  }, [pin, roomStatus, connected, quizzes, selectQuiz]);

  const availableClasses = store?.classes?.filter((c) => !c.archived) ?? [];
  const targetClass =
    availableClasses.find((c) => c.id === selectedClassId) ??
    store?.activeClass ??
    availableClasses[0];

  // Busca os IPs locais do servidor para o QR Code funcionar em celulares mesmo abrindo via localhost
  useEffect(() => {
    let active = true;
    const baseUrl = getServerBaseUrl();

    fetch(`${baseUrl}/api/network-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NetworkInfo | null) => {
        if (!active || !data) return;
        setNetworkInfo(data);
        const currentHost = window.location.hostname;
        if (LOOPBACK_HOSTS.has(currentHost) && data.primaryIp) {
          setSelectedHost(data.primaryIp);
        }
      })
      .catch(() => {
        // Silencioso: mantém window.location.origin como fallback
      });

    return () => {
      active = false;
    };
  }, [connected]);

  const importStudentsToRanking = () => {
    if (!store?.update || !store?.uid || participants.length === 0) return;
    const targetStudents = targetClass?.students ?? store.state?.students ?? [];
    const existing = new Set(targetStudents.map((s) => s.name.toLowerCase()));
    const newStudents: Student[] = participants
      .filter((p) => !existing.has(p.nickname.toLowerCase()))
      .map((p) => ({
        id: store.uid!(),
        name: p.nickname,
        avatar: p.avatar,
        score: 0,
      }));

    if (newStudents.length === 0) {
      alert(`Todos os alunos da sala já estão presentes em "${targetClass?.name ?? 'Ranking'}"!`);
      return;
    }

    store.update(
      (st) => ({
        ...st,
        students: [...st.students, ...newStudents],
      }),
      targetClass?.id
    );
    if (targetClass?.id && store.selectClass) {
      store.selectClass(targetClass.id);
    }
    setImported(`${newStudents.length} aluno(s) adicionado(s) em ${targetClass?.name ?? 'Ranking'}!`);
    setTimeout(() => setImported(null), 3500);
  };

  const connectedCount = participants.filter((p) => p.connected !== false).length;

  const isLoopback = typeof window !== 'undefined' && LOOPBACK_HOSTS.has(window.location.hostname);
  const resolvedOrigin = (() => {
    if (typeof window === 'undefined') return 'http://localhost:5173';
    if (networkInfo?.publicUrl) {
      return networkInfo.publicUrl.replace(/\/$/, '');
    }
    if (selectedHost) {
      const port = window.location.port ? `:${window.location.port}` : '';
      return `${window.location.protocol}//${selectedHost}${port}`;
    }
    return window.location.origin;
  })();

  const joinBaseUrl =
    typeof window !== 'undefined'
      ? `${resolvedOrigin}${window.location.pathname}#/entrar`
      : 'http://localhost:5173/#/entrar';

  const joinUrl = `${joinBaseUrl}${pin ? `?pin=${pin}` : ''}`;
  const isQrUsingLoopback = isLoopback && !selectedHost;

  const copyPin = async () => {
    if (!pin) return;
    if (await copyToClipboard(pin)) {
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    }
  };

  const copyLink = async () => {
    if (await copyToClipboard(joinUrl)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleEndRoom = () => {
    end();
    window.location.hash = '#/';
  };

  // Se há um Quiz ao Vivo rodando nesta sala, assume o palco de execução do Quiz!
  if (pin && quizState) {
    return (
      <QuizHostStage
        pin={pin}
        quizState={quizState}
        clockOffsetMs={clockOffsetMs}
        connected={connected}
        linkedClassId={roomConfig.classId ?? targetClass?.id}
        store={store}
        onNext={nextQuizPhase}
        onEndRoom={handleEndRoom}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen relative grid place-items-center p-6 text-center">
        <Shapes />
        <div className="relative z-10 space-y-4">
          <Loader2 className="w-12 h-12 animate-spin mx-auto text-yellow-300" />
          <h2 className="text-2xl font-black text-white">Criando Sala de Espera ao Vivo...</h2>
          <p className="text-white/70 font-semibold">Conectando ao servidor e gerando PIN único</p>
        </div>
      </div>
    );
  }

  // Tela de erro caso não tenha conseguido criar/conectar inicialmente
  if (!pin) {
    return (
      <div className="min-h-screen relative grid place-items-center p-6 text-center">
        <Shapes />
        <div className="relative z-10 max-w-md w-full bg-white text-[#2b0a5e] rounded-3xl p-8 shadow-2xl space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-100 text-rose-600 grid place-items-center">
            <WifiOff className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black">Falha ao abrir Sala ao Vivo</h2>
            <p className="text-gray-600 font-semibold text-sm">
              {error || 'Não foi possível conectar ao servidor do Lobby.'}
            </p>
          </div>
          <div className="flex gap-2 pt-2">
            <a
              href="#/"
              className="btn3d flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 font-bold text-sm grid place-items-center"
            >
              Voltar ao Painel
            </a>
            <button
              onClick={retry}
              className="btn3d flex-1 bg-[#1368ce] hover:bg-[#0f54a8] text-white py-3 font-bold text-sm flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tentar Novamente</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-4 md:p-8 flex flex-col justify-between overflow-x-hidden">
      <Shapes />

      {/* Header Bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400 text-[#2b0a5e] grid place-items-center shadow-lg">
            <Sparkles className="w-6 h-6 fill-current" />
          </div>
          <div>
            <p className="text-white/70 font-extrabold text-xs uppercase tracking-widest">
              Sala de Espera ao Vivo
            </p>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white drop-shadow">
              Lobby da Turma
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="#/"
            className="btn3d bg-white/15 hover:bg-white/20 text-white px-4 py-2.5 flex items-center gap-2 text-sm font-bold transition"
            title="Voltar ao Painel do Professor"
          >
            <Settings className="w-4 h-4" />
            <span>Painel</span>
          </a>

          <button
            onClick={() => setShowConfirmEnd(true)}
            className="btn3d bg-rose-600/80 hover:bg-rose-600 text-white px-4 py-2.5 flex items-center gap-2 text-sm font-bold transition"
            title="Encerrar esta sala de espera"
          >
            <XCircle className="w-4 h-4" />
            <span>Encerrar Sala</span>
          </button>
        </div>
      </header>

      {/* Reconnecting Banner */}
      {!connected && (
        <div className="relative z-10 max-w-6xl w-full mx-auto mb-4">
          <div className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-400 text-[#2b0a5e] font-extrabold text-sm shadow-lg">
            <WifiOff className="w-4 h-4 animate-pulse shrink-0" />
            <span>Conexão com o servidor interrompida. Reconectando automaticamente...</span>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="relative z-10 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 my-auto">
        {/* Left Column: PIN & QR Code Card */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-white text-[#2b0a5e] rounded-3xl p-6 shadow-[0_8px_0_rgba(0,0,0,0.25)] text-center space-y-4">
            <p className="text-xs font-black uppercase tracking-widest text-gray-400">
              PIN DE ENTRADA DOS ALUNOS
            </p>

            {/* Giant PIN Display */}
            <div className="bg-gray-100 rounded-2xl py-4 px-2 shadow-inner">
              <span className="text-5xl sm:text-6xl font-black tracking-[0.25em] text-[#46178f] select-all font-mono">
                {pin || '------'}
              </span>
            </div>

            {/* Copy Action Buttons */}
            <div className="flex gap-2 justify-center">
              <button
                onClick={copyPin}
                className={`btn3d px-4 py-2.5 flex-1 flex items-center justify-center gap-2 text-sm font-bold transition ${
                  copiedPin ? 'bg-emerald-600 text-white' : 'bg-[#1368ce] text-white hover:bg-[#0f54a8]'
                }`}
              >
                {copiedPin ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedPin ? 'PIN Copiado!' : 'Copiar PIN'}</span>
              </button>

              <button
                onClick={copyLink}
                className={`btn3d px-4 py-2.5 flex-1 flex items-center justify-center gap-2 text-sm font-bold transition ${
                  copiedLink ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-[#2b0a5e] hover:bg-gray-200'
                }`}
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? 'Link Copiado!' : 'Copiar Link'}</span>
              </button>
            </div>

            <hr className="border-gray-100 my-2" />

            {/* QR Code Section */}
            <div className="flex flex-col items-center space-y-2.5">
              <div className="bg-white p-3 rounded-2xl shadow-md border-2 border-gray-100 inline-block">
                <QRCodeSVG
                  value={joinUrl}
                  size={150}
                  level="M"
                  includeMargin={false}
                  className="rounded-lg"
                />
              </div>

              <p className="text-xs text-gray-500 font-bold">
                Escaneie com a câmera do celular para entrar direto
              </p>

              {/* URL legível na rede local */}
              <div className="w-full bg-gray-100 rounded-xl px-3 py-2 text-xs font-mono font-bold text-[#46178f] break-all select-all flex items-center justify-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                <span>{joinBaseUrl}</span>
              </div>

              {/* Seletor de adaptador de rede quando houver múltiplos IPs LAN */}
              {networkInfo && networkInfo.addresses.length > 1 && (
                <div className="w-full flex items-center justify-center gap-2 text-xs">
                  <label htmlFor="lan-ip-select" className="text-gray-500 font-bold shrink-0">
                    Rede Wi-Fi:
                  </label>
                  <select
                    id="lan-ip-select"
                    value={selectedHost}
                    onChange={(e) => setSelectedHost(e.target.value)}
                    className="bg-gray-100 border border-gray-200 rounded-lg px-2 py-1 font-bold text-[#2b0a5e] text-xs outline-none focus:ring-2 ring-[#46178f] max-w-[210px]"
                  >
                    {!isLoopback && <option value="">Endereço atual ({window.location.hostname})</option>}
                    {networkInfo.addresses.map((addr) => (
                      <option key={addr.address} value={addr.address}>
                        {addr.address} ({addr.interfaceName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Aviso se nenhum IP LAN foi encontrado e o QR está em localhost */}
              {isQrUsingLoopback && (
                <p className="text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-3 py-2 font-bold leading-snug">
                  Nenhum IP da rede local foi detectado. Para celulares na mesma rede, acesse o painel pelo IP do computador.
                </p>
              )}
            </div>
          </div>

          {/* Activity State Card / Action Button */}
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-5 border border-white/15 space-y-3">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-rose-500/20 border border-rose-400 text-white rounded-xl text-xs font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                <span>{error}</span>
              </div>
            )}

            {roomStatus === 'ENDED' ? (
              <button
                onClick={retry}
                className="btn3d w-full bg-[#1368ce] hover:bg-[#0f54a8] text-white text-lg font-black py-4 flex items-center justify-center gap-2 transition"
              >
                <RefreshCw className="w-5 h-5" />
                <span>Criar Nova Sala</span>
              </button>
            ) : roomStatus === 'STARTED' ? (
              <div className="space-y-3">
                <div className="bg-emerald-500 text-white rounded-2xl p-4 text-center space-y-1 shadow-lg">
                  <p className="text-sm font-black uppercase tracking-wider">Atividade Iniciada</p>
                  <p className="text-xs font-semibold text-emerald-100">
                    Os alunos já receberam o aviso em seus celulares!
                  </p>
                </div>

                {store?.update && participants.length > 0 && (
                  <div className="space-y-2">
                    {availableClasses.length > 1 && targetClass && (
                      <div className="flex items-center gap-2 text-xs font-bold text-white/80">
                        <span className="shrink-0">Importar para:</span>
                        <select
                          value={targetClass.id}
                          onChange={(e) => setSelectedClassId(e.target.value)}
                          className="flex-1 bg-white/15 border border-white/20 rounded-xl px-2.5 py-1.5 text-white font-bold outline-none"
                        >
                          {availableClasses.map((c) => (
                            <option key={c.id} value={c.id} className="text-[#2b0a5e]">
                              {c.icon} {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <button
                      onClick={importStudentsToRanking}
                      className="btn3d w-full bg-[#d89e00] hover:bg-[#b58400] text-[#2b0a5e] py-3 px-4 font-black text-sm flex items-center justify-center gap-2 transition"
                    >
                      {imported ? <Check className="w-5 h-5 text-emerald-800" /> : <UserPlus className="w-5 h-5" />}
                      <span>
                        {imported ?? `Importar Alunos para ${targetClass ? `"${targetClass.name}"` : 'o Ranking'}`}
                      </span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => window.open('#/projetor', 'projetor')}
                    className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white py-2.5 px-3 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Monitor className="w-4 h-4" />
                    <span>Abrir Projetor</span>
                  </button>
                  <a
                    href="#/"
                    className="btn3d bg-white/20 hover:bg-white/30 text-white py-2.5 px-3 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Ver Painel</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Modalidade de identificação dos alunos */}
                <div className="bg-black/20 rounded-2xl p-3.5 space-y-2.5 border border-white/10">
                  <span className="text-xs font-black uppercase tracking-wider text-yellow-300 flex items-center gap-1.5">
                    <IdCard className="w-4 h-4" />
                    <span>Identificação dos Alunos</span>
                  </span>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { mode: 'random', label: 'Aleatório', icon: Dices },
                        { mode: 'custom_name', label: 'Nome Próprio', icon: IdCard },
                        { mode: 'class_list', label: 'Lista da Turma', icon: ListChecks },
                      ] as Array<{ mode: JoinMode; label: string; icon: typeof Dices }>
                    ).map(({ mode, label, icon: Icon }) => {
                      const active = roomConfig.joinMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() =>
                            configureRoom(
                              mode,
                              mode === 'class_list'
                                ? roomConfig.classId ?? targetClass?.id ?? availableClasses[0]?.id ?? null
                                : roomConfig.classId
                            )
                          }
                          className={`rounded-xl px-2 py-2 text-[11px] font-extrabold flex flex-col items-center justify-center gap-1 transition border ${
                            active
                              ? 'bg-yellow-400 text-[#2b0a5e] border-yellow-200 shadow'
                              : 'bg-white/10 text-white/85 border-transparent hover:bg-white/20'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span className="leading-tight text-center">{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {roomConfig.joinMode === 'class_list' && availableClasses.length > 0 && (
                    <div className="space-y-1">
                      <select
                        value={roomConfig.classId ?? targetClass?.id ?? ''}
                        onChange={(e) => {
                          setSelectedClassId(e.target.value);
                          configureRoom('class_list', e.target.value);
                        }}
                        className="w-full bg-white text-[#2b0a5e] rounded-xl px-3 py-2 text-xs font-extrabold outline-none"
                      >
                        {availableClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.icon} {c.name} ({c.students.filter((s) => !s.hidden).length} alunos)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <p className="text-[11px] text-white/70 font-semibold leading-snug">
                    {roomConfig.joinMode === 'random'
                      ? 'Cada aluno recebe um apelido e avatar aleatório ao entrar.'
                      : roomConfig.joinMode === 'custom_name'
                        ? 'O aluno digita seu próprio nome ou apelido após o PIN.'
                        : `O aluno escolhe seu nome na lista de "${roomConfig.className ?? targetClass?.name ?? 'Turma'}".`}
                  </p>
                </div>

                {/* Seletor de Questionário para rodar ao vivo */}
                <div className="bg-black/20 rounded-2xl p-3.5 space-y-2 border border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-yellow-300 flex items-center gap-1.5">
                      <BookOpenCheck className="w-4 h-4" />
                      <span>Modo da Atividade</span>
                    </span>
                    <a
                      href="#/questionarios"
                      className="text-[11px] font-bold text-white/75 hover:text-white underline"
                    >
                      Gerenciar Quizzes
                    </a>
                  </div>

                  <select
                    value={selectedQuiz?.id ?? ''}
                    onChange={(e) => selectQuiz(e.target.value || null)}
                    className="w-full bg-white text-[#2b0a5e] rounded-xl px-3 py-2.5 text-sm font-extrabold outline-none focus:ring-2 ring-yellow-300"
                  >
                    <option value="">Sala Livre (sem questionário)</option>
                    {quizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.icon} {q.title} ({q.questions.length} pergunta{q.questions.length === 1 ? '' : 's'})
                      </option>
                    ))}
                  </select>

                  {selectedQuiz && (
                    <p className="text-[11px] font-bold text-emerald-200">
                      Quiz pronto: {selectedQuiz.icon} {selectedQuiz.title} ({selectedQuiz.questionCount} perguntas)
                    </p>
                  )}
                </div>

                <button
                  onClick={start}
                  disabled={connectedCount === 0 || !connected}
                  className="btn3d w-full bg-[#26890c] hover:bg-[#1f6f0a] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xl font-black py-4 flex items-center justify-center gap-3 transition shadow-[0_6px_0_#1a5c08]"
                >
                  <Play className="w-6 h-6 fill-current" />
                  <span>{selectedQuiz ? 'Iniciar Quiz ao Vivo' : 'Iniciar Atividade'}</span>
                </button>
              </div>
            )}

            <p className="text-white/60 text-center text-xs font-semibold">
              {connectedCount === 0
                ? 'Aguarde pelo menos 1 participante para iniciar'
                : `${connectedCount} aluno(s) pronto(s) para começar`}
            </p>
          </div>
        </section>

        {/* Right Column: Participants List & Real-time Counter */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/15 shadow-xl flex flex-col flex-1">
            {/* Counter Header */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Users className="w-6 h-6 text-yellow-300" />
                <h2 className="text-xl md:text-2xl font-black text-white tracking-wide">
                  Participantes
                </h2>
              </div>

              <div className="bg-yellow-400 text-[#2b0a5e] px-4 py-1.5 rounded-full font-black text-sm md:text-base shadow-md">
                {connectedCount} Conectado{connectedCount === 1 ? '' : 's'}
              </div>
            </div>

            {/* List */}
            <ParticipantList participants={participants} />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center text-white/50 text-xs font-semibold mt-4">
        Conexão do Servidor:{' '}
        <span className={connected ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
          {connected ? '● Ativa' : '○ Desconectada'}
        </span>{' '}
        — Ranking da Turma Live Lobby
      </footer>

      {/* Confirmation Modal to End Room */}
      <AnimatePresence>
        {showConfirmEnd && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4"
            onClick={() => setShowConfirmEnd(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white text-[#2b0a5e] rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-2xl font-black">Encerrar Sala de Espera?</h3>
              <p className="text-gray-600 font-semibold text-sm">
                Todos os alunos conectados serão notificados e a sala será finalizada.
              </p>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setShowConfirmEnd(false)}
                  className="btn3d flex-1 bg-gray-100 text-gray-700 py-3 font-bold"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleEndRoom}
                  className="btn3d flex-1 bg-rose-600 text-white py-3 font-bold"
                >
                  Sim, Encerrar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
