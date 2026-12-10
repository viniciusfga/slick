import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Eye,
  Image as ImageIcon,
  Plus,
  Save,
  Settings2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SCORING_CONFIG,
  OPTION_THEMES,
  QUIZ_CATEGORIES,
  QUIZ_COLORS,
  QUIZ_ICONS,
  QUIZ_POINTS_OPTIONS,
  QUIZ_TIME_LIMITS,
  cloneQuestion,
  createEmptyQuestion,
  quizUid,
  validateQuiz,
  type PointsMode,
  type QuestionType,
  type Quiz,
  type QuizQuestion,
  type QuizScoringConfig,
  type TimeLimitSeconds,
} from '../../types/quiz';
import { Shapes } from '../../ui';
import { QuizPreviewModal } from './QuizPreviewModal';

interface QuizEditorProps {
  initialQuiz: Quiz;
  onSave: (quiz: Quiz) => Promise<{ ok: true; quiz: Quiz } | { ok: false; error: string }>;
  onBack: () => void;
}

export function QuizEditor({ initialQuiz, onSave, onBack }: QuizEditorProps) {
  const [draft, setDraft] = useState<Quiz>(() => ({
    ...initialQuiz,
    questions:
      initialQuiz.questions.length > 0 ? initialQuiz.questions : [createEmptyQuestion('multiple_choice')],
  }));
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showMeta, setShowMeta] = useState(!initialQuiz.title.trim());
  const [showErrors, setShowErrors] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const safeIndex = Math.min(selectedIndex, Math.max(0, draft.questions.length - 1));
  const currentQuestion = draft.questions[safeIndex];
  const validation = useMemo(() => validateQuiz(draft), [draft]);
  const scoring: QuizScoringConfig = { ...DEFAULT_SCORING_CONFIG, ...(draft.scoring ?? {}) };

  const updateScoring = (patch: Partial<QuizScoringConfig>) => {
    mutateDraft((prev) => ({
      ...prev,
      scoring: { ...DEFAULT_SCORING_CONFIG, ...(prev.scoring ?? {}), ...patch },
    }));
  };

  const mutateDraft = (updater: (q: Quiz) => Quiz) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setSaveMessage(null);
    setSaveError(null);
  };

  const updateCurrentQuestion = (updater: (q: QuizQuestion) => QuizQuestion) => {
    mutateDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === safeIndex ? updater(q) : q)),
    }));
  };

  const changeQuestionType = (nextType: QuestionType) => {
    updateCurrentQuestion((q) => {
      if (q.type === nextType) return q;
      if (nextType === 'true_false') {
        return {
          ...q,
          type: 'true_false',
          options: [
            { id: quizUid('op'), text: 'Verdadeiro', isCorrect: true },
            { id: quizUid('op'), text: 'Falso', isCorrect: false },
          ],
        };
      }
      const nextOpts = [...q.options];
      while (nextOpts.length < 4) {
        nextOpts.push({ id: quizUid('op'), text: '', isCorrect: false });
      }
      return { ...q, type: 'multiple_choice', options: nextOpts };
    });
  };

  const addQuestion = (type: QuestionType = 'multiple_choice') => {
    const newQ = createEmptyQuestion(type);
    const nextIdx = draft.questions.length;
    mutateDraft((prev) => ({
      ...prev,
      questions: [...prev.questions, newQ],
    }));
    setSelectedIndex(nextIdx);
  };

  const duplicateAt = (idx: number) => {
    const copy = cloneQuestion(draft.questions[idx]);
    mutateDraft((prev) => {
      const next = [...prev.questions];
      next.splice(idx + 1, 0, copy);
      return { ...prev, questions: next };
    });
    setSelectedIndex(idx + 1);
  };

  const removeAt = (idx: number) => {
    if (draft.questions.length <= 1) return;
    mutateDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== idx),
    }));
    if (safeIndex >= idx && safeIndex > 0) {
      setSelectedIndex(safeIndex - 1);
    }
  };

  const moveAt = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.questions.length) return;
    mutateDraft((prev) => {
      const next = [...prev.questions];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, questions: next };
    });
    setSelectedIndex(target);
  };

  const handleSave = async () => {
    setShowErrors(true);
    setSaveError(null);
    if (!validation.valid) {
      if (validation.titleError) {
        setShowMeta(true);
      } else {
        const firstErrIdx = Object.keys(validation.questionErrors).map(Number).sort((a, b) => a - b)[0];
        if (typeof firstErrIdx === 'number') setSelectedIndex(firstErrIdx);
      }
      return;
    }

    setSaving(true);
    const res = await onSave(draft);
    setSaving(false);

    if (res.ok) {
      setDraft(res.quiz);
      setDirty(false);
      setSaveMessage('Questionário salvo com sucesso!');
      setTimeout(() => setSaveMessage(null), 3000);
    } else {
      setSaveError(res.error);
    }
  };

  const handleBack = () => {
    if (dirty && !confirm('Você tem alterações não salvas. Deseja sair sem salvar?')) {
      return;
    }
    onBack();
  };

  const currentQuestionErrors = showErrors ? validation.questionErrors[safeIndex] ?? [] : [];

  return (
    <div className="min-h-screen relative p-4 md:p-6">
      <Shapes />
      <div className="relative max-w-7xl mx-auto space-y-4">
        {/* Top Editor Header */}
        <header className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[240px]">
            <button
              type="button"
              onClick={handleBack}
              className="btn3d bg-white/15 hover:bg-white/25 p-2.5 text-white shrink-0"
              title="Voltar para biblioteca"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowMeta((v) => !v)}
              className="w-11 h-11 rounded-2xl grid place-items-center text-2xl shrink-0 border-2 border-white/30 shadow"
              style={{ backgroundColor: draft.color }}
              title="Editar cor, ícone e categoria"
            >
              {draft.icon}
            </button>

            <div className="flex-1 min-w-0">
              <input
                value={draft.title}
                onChange={(e) => mutateDraft((p) => ({ ...p, title: e.target.value }))}
                placeholder="Digite o título do questionário..."
                className={`w-full bg-transparent text-xl sm:text-2xl font-black text-white placeholder:text-white/50 outline-none border-b-2 transition ${
                  showErrors && validation.titleError
                    ? 'border-rose-400'
                    : 'border-transparent focus:border-yellow-300'
                }`}
              />
              <div className="flex items-center gap-2 text-xs font-bold text-white/70 mt-0.5">
                <span>{draft.category}</span>
                <span>•</span>
                <span>{draft.questions.length} pergunta(s)</span>
                {dirty && <span className="text-yellow-300">• Não salvo</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMeta((v) => !v)}
              className="btn3d bg-white/15 hover:bg-white/25 text-white px-3.5 py-2.5 text-xs flex items-center gap-1.5"
            >
              <Settings2 className="w-4 h-4" />
              <span>Detalhes</span>
              {showMeta ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white px-4 py-2.5 text-sm flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" />
              <span>Testar</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] disabled:opacity-50 text-white px-5 py-2.5 text-sm flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Salvando...' : 'Salvar Questionário'}</span>
            </button>
          </div>
        </header>

        {/* Feedback / Validation alerts */}
        {saveMessage && (
          <div className="bg-emerald-500 text-white rounded-2xl px-4 py-3 font-extrabold text-sm flex items-center gap-2 shadow-lg">
            <Check className="w-5 h-5" />
            <span>{saveMessage}</span>
          </div>
        )}

        {(saveError || (showErrors && !validation.valid)) && (
          <div className="bg-rose-500/20 border border-rose-400 text-white rounded-2xl px-4 py-3 text-sm font-bold flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-300 mt-0.5" />
            <div className="space-y-1">
              {saveError && <p>{saveError}</p>}
              {showErrors && validation.titleError && <p>{validation.titleError}</p>}
              {showErrors && Object.keys(validation.questionErrors).length > 0 && (
                <p>
                  Há pendências na(s) pergunta(s):{' '}
                  {Object.keys(validation.questionErrors)
                    .map((k) => `#${Number(k) + 1}`)
                    .join(', ')}
                  .
                </p>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Quiz Metadata Panel */}
        {showMeta && (
          <section className="bg-white text-[#2b0a5e] rounded-3xl p-5 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 space-y-2">
              <label htmlFor="quiz-desc" className="text-xs font-black uppercase tracking-wider text-gray-500">
                Descrição (opcional)
              </label>
              <textarea
                id="quiz-desc"
                rows={3}
                value={draft.description}
                onChange={(e) => mutateDraft((p) => ({ ...p, description: e.target.value }))}
                placeholder="Ex: Revisão do capítulo 3 para a prova bimestral"
                className="w-full bg-gray-100 focus:bg-white border-2 border-transparent focus:border-[#46178f] rounded-xl p-3 text-sm font-semibold outline-none"
              />
            </div>

            <div className="md:col-span-3 space-y-2">
              <label htmlFor="quiz-cat" className="text-xs font-black uppercase tracking-wider text-gray-500">
                Categoria / Disciplina
              </label>
              <select
                id="quiz-cat"
                value={draft.category}
                onChange={(e) => mutateDraft((p) => ({ ...p, category: e.target.value }))}
                className="w-full bg-gray-100 border-2 border-transparent focus:border-[#46178f] rounded-xl px-3 py-2.5 font-bold text-sm outline-none"
              >
                {QUIZ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <span className="text-xs font-black uppercase tracking-wider text-gray-500 block pt-1">Cor</span>
              <div className="flex flex-wrap gap-1.5">
                {QUIZ_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => mutateDraft((p) => ({ ...p, color: c }))}
                    className={`w-7 h-7 rounded-lg grid place-items-center transition ${
                      draft.color === c ? 'ring-2 ring-offset-2 ring-[#2b0a5e]' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  >
                    {draft.color === c && <Check className="w-4 h-4 text-white stroke-[3]" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-4 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-gray-500 block">Ícone</span>
              <div className="grid grid-cols-6 gap-1.5">
                {QUIZ_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => mutateDraft((p) => ({ ...p, icon: ic }))}
                    className={`h-10 rounded-xl text-xl grid place-items-center transition ${
                      draft.icon === ic ? 'bg-[#46178f]/15 ring-2 ring-[#46178f]' : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            {/* Regras de Pontuação Dinâmica */}
            <div className="md:col-span-12 pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="quiz-base-pts" className="text-xs font-black uppercase tracking-wider text-gray-500 block">
                  Pontuação-base (acerto normal)
                </label>
                <select
                  id="quiz-base-pts"
                  value={scoring.basePoints}
                  onChange={(e) => updateScoring({ basePoints: Number(e.target.value) })}
                  className="w-full bg-gray-100 rounded-xl px-3 py-2.5 text-sm font-extrabold outline-none"
                >
                  {[500, 1000, 1500, 2000].map((v) => (
                    <option key={v} value={v}>
                      {v.toLocaleString('pt-BR')} pontos (dobro: {(v * 2).toLocaleString('pt-BR')})
                    </option>
                  ))}
                </select>
              </div>

              <label className="bg-gray-50 border border-gray-200 rounded-2xl p-3 flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scoring.speedBonusEnabled}
                  onChange={(e) => updateScoring({ speedBonusEnabled: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[#46178f]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-black text-[#2b0a5e] block">
                    Pontuação por velocidade de resposta
                  </span>
                  <span className="text-[11px] font-semibold text-gray-500 block leading-snug">
                    {scoring.speedBonusEnabled
                      ? `Proporcional ao tempo restante (${Math.round(scoring.basePoints * 0.5)} a ${scoring.basePoints} pts).`
                      : `Pontuação fixa de ${scoring.basePoints} pts por acerto.`}
                  </span>
                </div>
              </label>

              <label className="bg-gray-50 border border-gray-200 rounded-2xl p-3 flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scoring.streakBonusEnabled}
                  onChange={(e) => updateScoring({ streakBonusEnabled: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[#46178f]"
                />
                <div className="space-y-0.5">
                  <span className="text-xs font-black text-[#2b0a5e] block">
                    Bônus de sequência (Streak 🔥)
                  </span>
                  <span className="text-[11px] font-semibold text-gray-500 block leading-snug">
                    {scoring.streakBonusEnabled
                      ? `+${scoring.streakStep} pts por acerto seguido (até +${scoring.streakMaxBonus} pts).`
                      : 'Desativado para este questionário.'}
                  </span>
                </div>
              </label>
            </div>
          </section>
        )}

        {/* Main 2-column Editor Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Question List */}
          <aside className="lg:col-span-4 bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-widest text-white/80">
                Perguntas ({draft.questions.length})
              </h2>
            </div>

            <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {draft.questions.map((q, idx) => {
                const isSelected = idx === safeIndex;
                const hasError = Boolean(validation.questionErrors[idx]);

                return (
                  <div
                    key={q.id}
                    onClick={() => setSelectedIndex(idx)}
                    className={`rounded-2xl p-3 cursor-pointer transition border-2 ${
                      isSelected
                        ? 'bg-white text-[#2b0a5e] border-yellow-300 shadow-lg'
                        : 'bg-white/10 text-white border-transparent hover:bg-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-black">
                          <span
                            className={`px-2 py-0.5 rounded-md ${
                              isSelected ? 'bg-[#46178f] text-white' : 'bg-black/25 text-white'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="opacity-70">
                            {q.type === 'true_false' ? 'V ou F' : 'Múltipla'} • {q.timeLimit}s
                          </span>
                          {hasError ? (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block"
                              title="Pergunta incompleta"
                            />
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block"
                              title="Pergunta pronta"
                            />
                          )}
                        </div>
                        <p className="font-bold text-sm truncate mt-1.5">
                          {q.prompt.trim() || 'Nova pergunta sem texto...'}
                        </p>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveAt(idx, -1)}
                          className="p-1 rounded-lg hover:bg-black/10 disabled:opacity-25"
                          title="Mover para cima"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.questions.length - 1}
                          onClick={() => moveAt(idx, 1)}
                          className="p-1 rounded-lg hover:bg-black/10 disabled:opacity-25"
                          title="Mover para baixo"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateAt(idx)}
                          className="p-1 rounded-lg hover:bg-black/10"
                          title="Duplicar pergunta"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={draft.questions.length <= 1}
                          onClick={() => removeAt(idx)}
                          className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-500 disabled:opacity-25"
                          title="Remover pergunta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => addQuestion('multiple_choice')}
                className="btn3d bg-[#d89e00] hover:bg-[#b58400] text-[#2b0a5e] py-2.5 px-3 text-xs font-black flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Múltipla Escolha</span>
              </button>
              <button
                type="button"
                onClick={() => addQuestion('true_false')}
                className="btn3d bg-white/15 hover:bg-white/25 text-white py-2.5 px-3 text-xs font-black flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Verdadeiro/Falso</span>
              </button>
            </div>
          </aside>

          {/* Right Column: Active Question Stage */}
          {currentQuestion && (
            <section className="lg:col-span-8 bg-white text-[#2b0a5e] rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
              {/* Question Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => changeQuestionType('multiple_choice')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                      currentQuestion.type === 'multiple_choice'
                        ? 'bg-[#46178f] text-white shadow'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Múltipla Escolha
                  </button>
                  <button
                    type="button"
                    onClick={() => changeQuestionType('true_false')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                      currentQuestion.type === 'true_false'
                        ? 'bg-[#46178f] text-white shadow'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Verdadeiro / Falso
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 bg-gray-100 rounded-xl px-3 py-1.5 text-xs font-extrabold">
                    <Clock className="w-4 h-4 text-[#46178f]" />
                    <select
                      value={currentQuestion.timeLimit}
                      onChange={(e) =>
                        updateCurrentQuestion((q) => ({
                          ...q,
                          timeLimit: Number(e.target.value) as TimeLimitSeconds,
                        }))
                      }
                      className="bg-transparent outline-none font-extrabold"
                    >
                      {QUIZ_TIME_LIMITS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec} segundos
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5 bg-gray-100 rounded-xl px-3 py-1.5 text-xs font-extrabold">
                    <Sparkles className="w-4 h-4 text-[#d89e00]" />
                    <select
                      value={currentQuestion.pointsMode}
                      onChange={(e) =>
                        updateCurrentQuestion((q) => ({
                          ...q,
                          pointsMode: e.target.value as PointsMode,
                        }))
                      }
                      className="bg-transparent outline-none font-extrabold"
                    >
                      {QUIZ_POINTS_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              {currentQuestionErrors.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3 text-xs font-bold space-y-1">
                  {currentQuestionErrors.map((err, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Prompt Input */}
              <div className="space-y-2">
                <label className="text-xs font-black uppercase tracking-wider text-gray-400">
                  Pergunta #{safeIndex + 1}
                </label>
                <textarea
                  rows={2}
                  value={currentQuestion.prompt}
                  onChange={(e) => updateCurrentQuestion((q) => ({ ...q, prompt: e.target.value }))}
                  placeholder="Comece a digitar sua pergunta aqui..."
                  className="w-full bg-gray-100 focus:bg-white border-2 border-transparent focus:border-[#46178f] rounded-2xl p-4 text-xl sm:text-2xl font-black text-center outline-none transition resize-none"
                />
              </div>

              {/* Optional Image URL */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2">
                  <ImageIcon className="w-4 h-4 text-gray-400 shrink-0" />
                  <input
                    value={currentQuestion.imageUrl ?? ''}
                    onChange={(e) =>
                      updateCurrentQuestion((q) => ({
                        ...q,
                        imageUrl: e.target.value || undefined,
                      }))
                    }
                    placeholder="URL de imagem opcional (ex: https://...)"
                    className="flex-1 bg-transparent text-xs font-semibold outline-none"
                  />
                </div>
                {currentQuestion.imageUrl && (
                  <img
                    src={currentQuestion.imageUrl}
                    alt="Prévia da pergunta"
                    className="max-h-40 mx-auto rounded-xl object-contain border border-gray-100"
                  />
                )}
              </div>

              {/* Kahoot-style Colored Options Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-gray-400">
                    Alternativas (marque ✓ na resposta correta)
                  </span>
                  {currentQuestion.type === 'multiple_choice' && currentQuestion.options.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentQuestion((q) => ({
                          ...q,
                          options: [...q.options, { id: quizUid('op'), text: '', isCorrect: false }],
                        }))
                      }
                      className="text-xs font-extrabold text-[#1368ce] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar alternativa
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuestion.options.map((opt, i) => {
                    const theme = OPTION_THEMES[i % OPTION_THEMES.length];
                    return (
                      <div
                        key={opt.id}
                        className={`${theme.bg} rounded-2xl p-3 flex items-center gap-2.5 shadow-[0_5px_0_rgba(0,0,0,0.2)] transition ${
                          opt.isCorrect ? 'ring-4 ring-yellow-300' : ''
                        }`}
                      >
                        <span className="w-10 h-10 rounded-xl bg-black/20 text-white grid place-items-center text-xl shrink-0">
                          {theme.shape}
                        </span>

                        <input
                          value={opt.text}
                          readOnly={currentQuestion.type === 'true_false'}
                          onChange={(e) =>
                            updateCurrentQuestion((q) => ({
                              ...q,
                              options: q.options.map((o) =>
                                o.id === opt.id ? { ...o, text: e.target.value } : o
                              ),
                            }))
                          }
                          placeholder={`Alternativa ${i + 1}`}
                          className="flex-1 min-w-0 bg-white/95 focus:bg-white text-[#2b0a5e] rounded-xl px-3 py-2.5 font-bold text-sm outline-none"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            updateCurrentQuestion((q) => ({
                              ...q,
                              options: q.options.map((o) => {
                                if (q.type === 'true_false') {
                                  return { ...o, isCorrect: o.id === opt.id };
                                }
                                return o.id === opt.id ? { ...o, isCorrect: !o.isCorrect } : o;
                              }),
                            }))
                          }
                          title={opt.isCorrect ? 'Alternativa correta' : 'Marcar como correta'}
                          className={`w-10 h-10 rounded-full border-2 grid place-items-center shrink-0 transition ${
                            opt.isCorrect
                              ? 'bg-emerald-500 border-white text-white scale-105 shadow'
                              : 'bg-black/15 border-white/60 text-white/50 hover:text-white'
                          }`}
                        >
                          <Check className="w-5 h-5 stroke-[3]" />
                        </button>

                        {currentQuestion.type === 'multiple_choice' && currentQuestion.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateCurrentQuestion((q) => ({
                                ...q,
                                options: q.options.filter((o) => o.id !== opt.id),
                              }))
                            }
                            className="p-1.5 rounded-lg bg-black/15 hover:bg-black/30 text-white/80"
                            title="Remover alternativa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Optional Explanation */}
              <div className="space-y-1.5 pt-2 border-t border-gray-100">
                <label className="text-xs font-black uppercase tracking-wider text-gray-400">
                  Explicação / Curiosidade após resposta (opcional)
                </label>
                <input
                  value={currentQuestion.explanation ?? ''}
                  onChange={(e) =>
                    updateCurrentQuestion((q) => ({
                      ...q,
                      explanation: e.target.value || undefined,
                    }))
                  }
                  placeholder="Ex: Júpiter tem mais de 11 vezes o diâmetro da Terra."
                  className="w-full bg-gray-100 focus:bg-white border-2 border-transparent focus:border-[#46178f] rounded-xl px-4 py-2.5 text-sm font-semibold outline-none"
                />
              </div>
            </section>
          )}
        </div>
      </div>

      {showPreview && <QuizPreviewModal quiz={draft} onClose={() => setShowPreview(false)} />}
    </div>
  );
}
