import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  FileDown,
  Flame,
  Home,
  Monitor,
  Save,
  Target,
  Trophy,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Store, Student } from '../../store';
import type { QuizFinalReport } from '../../types/lobby';
import { getServerBaseUrl } from '../../services/socket';
import { exportQuizReportPdf } from '../../services/reportPdf';
import { Avatar } from '../../ui';

interface QuizReportViewProps {
  report: QuizFinalReport;
  store?: Partial<Store>;
  initialClassId?: string | null;
  readOnlyHistory?: boolean;
  savedClassName?: string;
  onEndRoom?: () => void;
  onClose?: () => void;
}

const PODIUM_STYLES = [
  { bg: 'from-yellow-300 to-amber-500', h: 'h-52', size: 120 },
  { bg: 'from-slate-200 to-slate-400', h: 'h-40', size: 102 },
  { bg: 'from-orange-300 to-orange-600', h: 'h-32', size: 92 },
];

function formatSeconds(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(1)}s`;
}

export function QuizReportView({
  report,
  store,
  initialClassId,
  readOnlyHistory = false,
  savedClassName,
  onEndRoom,
  onClose,
}: QuizReportViewProps) {
  const availableClasses = store?.classes?.filter((c) => !c.archived) ?? [];
  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId ?? store?.activeClass?.id ?? availableClasses[0]?.id ?? ''
  );
  const [appliedPoints, setAppliedPoints] = useState(false);
  const [savingHistory, setSavingHistory] = useState(false);
  const [savedHistoryMsg, setSavedHistoryMsg] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const targetClass =
    availableClasses.find((c) => c.id === selectedClassId) ??
    store?.activeClass ??
    availableClasses[0];

  const top3 = report.standings.slice(0, 3);
  const podiumOrder = [1, 0, 2].filter((i) => top3[i]);

  // SVG Donut math
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const correctStroke = (report.accuracyRate / 100) * circumference;

  const applyScoresToClass = () => {
    if (!store?.update || !store?.uid || appliedPoints) return;

    store.update(
      (st) => {
        const byId = new Map<string, Student>();
        const byName = new Map<string, Student>();
        const cloned = st.students.map((s) => {
          const copy = { ...s };
          byId.set(copy.id, copy);
          byName.set(copy.name.trim().toLowerCase(), copy);
          return copy;
        });

        for (const p of report.standings) {
          const existing =
            (p.linkedStudentId ? byId.get(p.linkedStudentId) : undefined) ??
            byName.get(p.nickname.trim().toLowerCase());

          if (existing) {
            existing.score += p.score;
          } else {
            const added: Student = {
              id: store.uid!(),
              name: p.nickname,
              avatar: p.avatar,
              score: p.score,
            };
            cloned.push(added);
            byId.set(added.id, added);
            byName.set(added.name.trim().toLowerCase(), added);
          }
        }

        return { ...st, students: cloned };
      },
      targetClass?.id
    );

    if (targetClass?.id && store.selectClass) {
      store.selectClass(targetClass.id);
    }

    setAppliedPoints(true);
  };

  const handleSaveToHistory = async () => {
    if (!targetClass || savingHistory || savedHistoryMsg) return;
    setSavingHistory(true);
    setHistoryError(null);

    try {
      const res = await fetch(`${getServerBaseUrl()}/api/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: targetClass.id,
          className: targetClass.name,
          appliedPointsToRanking: appliedPoints,
          report,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSavedHistoryMsg(`Salvo no histórico de "${targetClass.name}"!`);
      } else {
        setHistoryError(data.error || 'Não foi possível salvar no histórico.');
      }
    } catch {
      setHistoryError('Servidor indisponível para salvar o histórico.');
    } finally {
      setSavingHistory(false);
    }
  };

  return (
    <div className="space-y-8 pb-8">
      {/* Banner Title & Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-yellow-300 font-black uppercase tracking-widest text-xs">
            Relatório Final do Questionário {savedClassName ? `• ${savedClassName}` : ''}
          </p>
          <h2 className="text-3xl sm:text-5xl font-black text-white drop-shadow flex items-center gap-3 flex-wrap">
            <span>{report.quizIcon}</span>
            <span>{report.quizTitle}</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportQuizReportPdf(report, savedClassName ?? targetClass?.name)}
            className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white px-4 py-2.5 text-sm font-black flex items-center gap-2"
          >
            <FileDown className="w-4 h-4" />
            <span>Exportar PDF</span>
          </button>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="btn3d bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 text-sm font-black"
            >
              Fechar
            </button>
          ) : (
            <a
              href="#/"
              className="btn3d bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 text-sm font-black flex items-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Painel do Professor</span>
            </a>
          )}
        </div>
      </div>

      {/* ─── PÓDIO DOS 3 PRIMEIROS COLOCADOS ─────────────────────────────────── */}
      {top3.length > 0 && (
        <section className="flex justify-center items-end gap-4 sm:gap-6 flex-wrap pt-2">
          {podiumOrder.map((slot) => {
            const p = top3[slot];
            const st = PODIUM_STYLES[slot];
            return (
              <motion.div
                key={p.participantId}
                initial={{ y: 36, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: slot === 0 ? 0.25 : slot === 1 ? 0.12 : 0.04 }}
                className="flex flex-col items-center w-48 sm:w-56"
              >
                {slot === 0 && <Crown className="w-12 h-12 text-yellow-300 fill-yellow-300 shine mb-1" />}
                <Avatar id={p.avatar} size={st.size} className={slot === 0 ? 'shine' : ''} />
                <div className="mt-2 text-xl sm:text-2xl font-black text-center leading-tight line-clamp-2 max-w-full">
                  {p.nickname}
                </div>
                <div className="text-xl sm:text-2xl font-black text-yellow-200 tabular-nums">
                  {p.score.toLocaleString('pt-BR')} pts
                </div>
                <div className="text-xs font-bold text-white/80">
                  {p.correctCount}/{report.totalQuestions} acertos
                  {p.bestStreak >= 2 ? ` • 🔥 ${p.bestStreak}` : ''}
                </div>
                <div
                  className={`mt-2.5 w-full ${st.h} rounded-t-3xl bg-gradient-to-b ${st.bg} grid place-items-start justify-center pt-4 shadow-[inset_0_-10px_0_rgba(0,0,0,.2)]`}
                >
                  <span className="text-5xl font-black text-white/90">{p.rank}º</span>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}

      {/* ─── AÇÕES DE HISTÓRICO & RANKING DA TURMA (modo ao vivo) ────────────── */}
      {!readOnlyHistory && store?.update && (
        <section className="bg-white text-[#2b0a5e] rounded-3xl p-5 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-black">Salvar no Histórico e Integrar à Turma</h3>
              <p className="text-xs font-bold text-gray-500">
                Salve este relatório completo no histórico da turma e, se desejar, some os pontos ao ranking principal.
              </p>
            </div>
            {availableClasses.length > 1 && targetClass && (
              <select
                value={targetClass.id}
                onChange={(e) => setSelectedClassId(e.target.value)}
                disabled={appliedPoints && Boolean(savedHistoryMsg)}
                className="bg-gray-100 border border-gray-200 rounded-xl px-3 py-2.5 font-extrabold text-sm outline-none"
              >
                {availableClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {historyError && (
            <p className="text-xs font-bold bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-xl">
              {historyError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={savingHistory || Boolean(savedHistoryMsg) || !targetClass}
              onClick={handleSaveToHistory}
              className={`btn3d py-3 px-4 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
                savedHistoryMsg
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#46178f] hover:bg-[#371173] text-white'
              }`}
            >
              {savedHistoryMsg ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>{savedHistoryMsg ?? (savingHistory ? 'Salvando...' : 'Salvar no Histórico')}</span>
            </button>

            <button
              type="button"
              disabled={appliedPoints}
              onClick={applyScoresToClass}
              className={`btn3d py-3 px-4 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition ${
                appliedPoints
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#d89e00] hover:bg-[#b58400] text-[#2b0a5e]'
              }`}
            >
              {appliedPoints ? <Check className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
              <span>{appliedPoints ? 'Pontos Somados!' : 'Somar ao Ranking'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.open('#/projetor', 'projetor')}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white py-3 px-4 text-xs sm:text-sm font-black flex items-center justify-center gap-2"
            >
              <Monitor className="w-4 h-4" />
              <span>Abrir Projetor</span>
            </button>

            {onEndRoom && (
              <button
                type="button"
                onClick={onEndRoom}
                className="btn3d bg-rose-600 hover:bg-rose-700 text-white py-3 px-4 text-xs sm:text-sm font-black flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" />
                <span>Encerrar Sala</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* ─── 7 INDICADORES PRINCIPAIS ────────────────────────────────────────── */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[#46178f]" /> Participantes
          </p>
          <p className="text-3xl font-black mt-1">{report.totalParticipants}</p>
          <p className="text-xs font-bold text-gray-500">alunos na atividade</p>
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Taxa de Acertos
          </p>
          <p className="text-3xl font-black text-emerald-600 mt-1">{report.accuracyRate}%</p>
          <p className="text-xs font-bold text-gray-500">{report.totalCorrectAnswers} respostas corretas</p>
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5 text-rose-600" /> Taxa de Erros
          </p>
          <p className="text-3xl font-black text-rose-600 mt-1">{report.errorRate}%</p>
          <p className="text-xs font-bold text-gray-500">{report.totalWrongAnswers} erros / sem resp.</p>
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-[#1368ce]" /> Aproveitamento
          </p>
          <p className="text-2xl font-black text-[#46178f] mt-1">{report.performanceLabel}</p>
          <p className="text-xs font-bold text-gray-500">{report.overallPerformancePct}% de desempenho geral</p>
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <BarChart3 className="w-3.5 h-3.5 text-[#d89e00]" /> Média de Pontuação
          </p>
          <p className="text-3xl font-black mt-1 tabular-nums">{report.averageScore.toLocaleString('pt-BR')}</p>
          <p className="text-xs font-bold text-gray-500">pontos por participante</p>
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-500" /> Melhor Desempenho
          </p>
          {report.topPerformer ? (
            <div className="flex items-center gap-2.5 mt-2">
              <Avatar id={report.topPerformer.avatar} size={38} />
              <div className="min-w-0">
                <p className="font-black text-sm truncate">{report.topPerformer.nickname}</p>
                <p className="text-xs font-bold text-emerald-700">
                  {report.topPerformer.score.toLocaleString('pt-BR')} pts ({report.topPerformer.correctCount}/
                  {report.totalQuestions})
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xl font-black mt-1">—</p>
          )}
        </div>

        <div className="bg-white text-[#2b0a5e] rounded-2xl p-4 shadow-lg col-span-2">
          <p className="text-[11px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-orange-500" /> Resposta Mais Rápida
          </p>
          {report.fastestResponder ? (
            <div className="flex items-center gap-3 mt-2">
              <Avatar id={report.fastestResponder.avatar} size={40} />
              <div className="min-w-0">
                <p className="font-black text-base truncate">{report.fastestResponder.nickname}</p>
                <p className="text-xs font-bold text-gray-600">
                  <strong className="text-[#46178f]">
                    {formatSeconds(report.fastestResponder.responseTimeMs)}
                  </strong>{' '}
                  na Pergunta #{report.fastestResponder.questionIndex + 1}
                  {report.fastestResponder.isCorrect ? ' (correta)' : ''}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xl font-black mt-1">Sem respostas registradas</p>
          )}
        </div>
      </section>

      {/* ─── GRÁFICOS: ACERTOS VS ERROS & DESEMPENHO POR PERGUNTA ────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Donut Acertos vs Erros */}
        <div className="lg:col-span-4 bg-white text-[#2b0a5e] rounded-3xl p-6 shadow-xl flex flex-col items-center justify-center gap-4">
          <h3 className="text-lg font-black self-start">Acertos e Erros</h3>
          <div className="relative w-40 h-40 grid place-items-center">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle cx="70" cy="70" r={radius} fill="none" stroke="#ffe4e6" strokeWidth="18" />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#16a34a"
                strokeWidth="18"
                strokeDasharray={`${correctStroke} ${circumference}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute text-center">
              <p className="text-3xl font-black text-emerald-600">{report.accuracyRate}%</p>
              <p className="text-[11px] font-extrabold text-gray-400 uppercase">Acertos</p>
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-2 text-xs font-extrabold">
            <div className="bg-emerald-50 text-emerald-800 rounded-xl p-2.5 text-center">
              <span className="block text-lg font-black">{report.totalCorrectAnswers}</span>
              Acertos ({report.accuracyRate}%)
            </div>
            <div className="bg-rose-50 text-rose-800 rounded-xl p-2.5 text-center">
              <span className="block text-lg font-black">{report.totalWrongAnswers}</span>
              Erros ({report.errorRate}%)
            </div>
          </div>
        </div>

        {/* Gráfico de Desempenho por Pergunta */}
        <div className="lg:col-span-8 bg-white text-[#2b0a5e] rounded-3xl p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-black">Desempenho por Pergunta</h3>
            <span className="text-xs font-bold text-gray-400">% de acerto e tempo médio</span>
          </div>

          <div className="space-y-3">
            {report.questionReports.map((q) => {
              const barColor =
                q.accuracyPct >= 70
                  ? 'bg-emerald-500'
                  : q.accuracyPct >= 40
                    ? 'bg-amber-400'
                    : 'bg-rose-500';
              return (
                <div key={q.questionId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="truncate">
                      <span className="text-[#46178f]">P{q.questionIndex + 1}:</span> {q.prompt}
                    </span>
                    <span className="shrink-0 text-gray-600 flex items-center gap-2">
                      <span>{q.accuracyPct}%</span>
                      <span className="text-gray-400 font-bold">({formatSeconds(q.averageResponseTimeMs)})</span>
                    </span>
                  </div>
                  <div className="w-full h-3.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(4, q.accuracyPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── DETALHAMENTO POR PERGUNTA ───────────────────────────────────────── */}
      <section className="space-y-3">
        <h3 className="text-2xl font-black text-white">Detalhamento por Pergunta</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {report.questionReports.map((q) => {
            const sortedOpts = [...q.optionBreakdown].sort((a, b) => b.count - a.count);
            const mostChosen = sortedOpts[0];
            return (
              <div
                key={q.questionId}
                className="bg-white text-[#2b0a5e] rounded-3xl p-5 shadow-xl space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#46178f]">
                      Pergunta {q.questionIndex + 1} • Limite {q.timeLimit}s
                    </span>
                    <h4 className="font-black text-base leading-snug">{q.prompt}</h4>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-black ${
                      q.accuracyPct >= 70
                        ? 'bg-emerald-100 text-emerald-800'
                        : q.accuracyPct >= 40
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {q.accuracyPct}% acerto
                  </span>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-900">
                  <strong>Correta:</strong> {q.correctOptionTexts.join(', ')}
                </div>

                <div className="flex flex-wrap gap-3 text-xs font-bold text-gray-600">
                  <span className="text-emerald-700">✓ {q.correctCount} acerto(s)</span>
                  <span className="text-rose-600">✕ {q.wrongCount + q.unansweredCount} erro(s)</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Média: {formatSeconds(q.averageResponseTimeMs)}
                  </span>
                  {mostChosen && mostChosen.count > 0 && (
                    <span className="text-[#46178f]">
                      Mais escolhida: &ldquo;{mostChosen.text}&rdquo; ({mostChosen.count})
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 pt-1 border-t border-gray-100">
                  {q.optionBreakdown.map((opt) => (
                    <div key={opt.id} className="space-y-0.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={`truncate ${opt.isCorrect ? 'text-emerald-700 font-black' : 'text-gray-600'}`}>
                          {opt.isCorrect ? '✓ ' : ''}
                          {opt.text}
                        </span>
                        <span className="shrink-0 tabular-nums text-gray-500">
                          {opt.count} ({opt.percentage}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${opt.isCorrect ? 'bg-emerald-500' : 'bg-indigo-400'}`}
                          style={{ width: `${opt.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── RANKING FINAL DOS PARTICIPANTES ─────────────────────────────────── */}
      <section className="bg-white text-[#2b0a5e] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[#d89e00]" />
            <span>Ranking Final dos Participantes</span>
          </h3>
          <span className="text-xs font-bold text-gray-400">{report.standings.length} aluno(s)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-gray-100 text-xs uppercase tracking-wider text-gray-400">
                <th className="py-2.5 pr-3">Pos.</th>
                <th className="py-2.5 px-3">Participante</th>
                <th className="py-2.5 px-3">Pontuação</th>
                <th className="py-2.5 px-3">Acertos</th>
                <th className="py-2.5 px-3">Melhor Streak</th>
                <th className="py-2.5 pl-3">Tempo Médio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {report.standings.map((p) => (
                <tr key={p.participantId} className="hover:bg-gray-50">
                  <td className="py-3 pr-3 font-black text-base text-[#46178f]">{p.rank}º</td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar id={p.avatar} size={36} />
                      <span className="font-black">{p.nickname}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-black tabular-nums text-base">
                    {p.score.toLocaleString('pt-BR')} pts
                  </td>
                  <td className="py-3 px-3 font-bold text-emerald-700">
                    {p.correctCount}/{report.totalQuestions}
                  </td>
                  <td className="py-3 px-3 font-bold">
                    {p.bestStreak >= 2 ? (
                      <span className="inline-flex items-center gap-1 text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full text-xs">
                        <Flame className="w-3.5 h-3.5 fill-current" /> {p.bestStreak}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="py-3 pl-3 font-bold text-gray-600 tabular-nums">
                    {formatSeconds(p.averageResponseTimeMs)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
