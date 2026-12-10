import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Sparkles, X, XCircle } from 'lucide-react';
import { OPTION_THEMES, QUIZ_POINTS_OPTIONS, type Quiz } from '../../types/quiz';

interface QuizPreviewModalProps {
  quiz: Quiz;
  onClose: () => void;
}

export function QuizPreviewModal({ quiz, onClose }: QuizPreviewModalProps) {
  const [index, setIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

  const total = quiz.questions.length;
  const question = quiz.questions[index];

  if (!question) return null;

  const pointsInfo = QUIZ_POINTS_OPTIONS.find((p) => p.value === question.pointsMode) ?? QUIZ_POINTS_OPTIONS[0];
  const selectedOpt = question.options.find((o) => o.id === selectedOptionId);
  const revealed = selectedOptionId !== null;

  const goTo = (nextIdx: number) => {
    setIndex(nextIdx);
    setSelectedOptionId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#2b0a5e] text-white rounded-3xl w-full max-w-4xl shadow-2xl border border-white/15 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-6 py-4 bg-black/25 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl grid place-items-center text-xl shrink-0"
              style={{ backgroundColor: quiz.color }}
            >
              {quiz.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-widest text-yellow-300">
                Pré-visualização • Pergunta {index + 1} de {total}
              </p>
              <h3 className="text-lg font-black truncate">{quiz.title || 'Questionário sem título'}</h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-yellow-300" />
              {question.timeLimit}s
            </span>
            <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              {pointsInfo.points.toLocaleString('pt-BR')} pts
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          <div className="bg-white text-[#2b0a5e] rounded-3xl p-6 text-center shadow-xl space-y-4">
            <h2 className="text-2xl sm:text-3xl font-black leading-snug">
              {question.prompt || 'Pergunta sem enunciado'}
            </h2>
            {question.imageUrl && (
              <img
                src={question.imageUrl}
                alt="Imagem da pergunta"
                className="max-h-52 mx-auto rounded-2xl object-contain border border-gray-100 shadow-sm"
              />
            )}
          </div>

          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {question.options.map((opt, i) => {
              const theme = OPTION_THEMES[i % OPTION_THEMES.length];
              const isSelected = opt.id === selectedOptionId;
              const dimmed = revealed && !opt.isCorrect && !isSelected;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedOptionId(opt.id)}
                  className={`btn3d ${theme.bg} text-white p-4 sm:p-5 text-left flex items-center gap-3.5 transition-all ${
                    dimmed ? 'opacity-40 scale-[0.98]' : 'opacity-100'
                  } ${revealed && opt.isCorrect ? 'ring-4 ring-yellow-300 scale-[1.01]' : ''}`}
                >
                  <span className="w-11 h-11 rounded-xl bg-black/20 grid place-items-center text-2xl shrink-0">
                    {theme.shape}
                  </span>
                  <span className="flex-1 text-lg font-black leading-snug">
                    {opt.text || `Alternativa ${i + 1}`}
                  </span>
                  {revealed && opt.isCorrect && <CheckCircle2 className="w-7 h-7 text-yellow-200 shrink-0" />}
                  {revealed && isSelected && !opt.isCorrect && <XCircle className="w-7 h-7 text-white shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Feedback & Explanation */}
          {revealed && (
            <div
              className={`rounded-2xl p-4 border flex items-start gap-3 ${
                selectedOpt?.isCorrect
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                  : 'bg-rose-500/20 border-rose-400 text-rose-100'
              }`}
            >
              {selectedOpt?.isCorrect ? (
                <CheckCircle2 className="w-6 h-6 shrink-0 text-emerald-300 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 shrink-0 text-rose-300 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="font-black text-base">
                  {selectedOpt?.isCorrect
                    ? 'Resposta correta!'
                    : 'Ops! Resposta incorreta (a correta está destacada em amarelo).'}
                </p>
                {question.explanation && (
                  <p className="text-sm font-semibold text-white/90">{question.explanation}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-6 py-4 bg-black/25 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
            className="btn3d bg-white/15 hover:bg-white/25 disabled:opacity-35 px-4 py-2.5 text-sm flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>

          <div className="flex items-center gap-1.5 flex-wrap justify-center">
            {quiz.questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => goTo(i)}
                className={`w-8 h-8 rounded-lg font-black text-xs transition ${
                  i === index ? 'bg-yellow-400 text-[#2b0a5e]' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>

          {index < total - 1 ? (
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] px-4 py-2.5 text-sm flex items-center gap-2"
            >
              <span>Próxima</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="btn3d bg-yellow-400 hover:bg-yellow-300 text-[#2b0a5e] px-5 py-2.5 text-sm font-black"
            >
              Concluir Prévia
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
