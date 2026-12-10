import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  Eye,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { QuizStore } from '../../hooks/useQuizzes';
import {
  QUIZ_CATEGORIES,
  createEmptyQuiz,
  estimateQuizDurationSeconds,
  type Quiz,
} from '../../types/quiz';
import { Shapes } from '../../ui';
import { QuizEditor } from './QuizEditor';
import { QuizPreviewModal } from './QuizPreviewModal';

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const min = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem > 0 ? `${min}m ${rem}s` : `${min}m`;
}

function downloadJson(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'questionario'
  );
}

export function QuizLibrary({
  quizzes,
  loading,
  syncStatus,
  saveQuiz,
  deleteQuiz,
  duplicateQuiz,
  importQuizzesJson,
  exportQuizzesJson,
}: QuizStore) {
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [previewQuiz, setPreviewQuiz] = useState<Quiz | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('Todas');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      if (category !== 'Todas' && quiz.category !== category) return false;
      if (!q) return true;
      return (
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q) ||
        quiz.category.toLowerCase().includes(q)
      );
    });
  }, [quizzes, search, category]);

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const res = await importQuizzesJson(text);
      if (res.ok) {
        setFeedback({ type: 'ok', text: `${res.count} questionário(s) importado(s) com sucesso!` });
      } else {
        setFeedback({ type: 'err', text: res.error });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível ler o arquivo selecionado.' });
    }
  };

  if (editingQuiz) {
    return (
      <QuizEditor
        initialQuiz={editingQuiz}
        onSave={saveQuiz}
        onBack={() => setEditingQuiz(null)}
      />
    );
  }

  return (
    <div className="min-h-screen relative p-4 md:p-8">
      <Shapes />

      <div className="relative max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <a
              href="#/"
              className="btn3d bg-white/15 hover:bg-white/25 p-3 text-white"
              title="Voltar ao Painel do Professor"
            >
              <ArrowLeft className="w-5 h-5" />
            </a>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-white/70 font-bold text-xs uppercase tracking-widest">
                  Biblioteca do Professor
                </p>
                {syncStatus === 'synced' ? (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 inline-flex items-center gap-1">
                    <Cloud className="w-3 h-3" /> Sincronizado
                  </span>
                ) : syncStatus === 'syncing' || syncStatus === 'connecting' ? (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 inline-flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" /> Sincronizando...
                  </span>
                ) : (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 inline-flex items-center gap-1">
                    <CloudOff className="w-3 h-3" /> Modo Local
                  </span>
                )}
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight flex items-center gap-2">
                <BookOpenCheck className="w-8 h-8 text-yellow-300" />
                <span>Questionários ({quizzes.length})</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn3d bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 text-sm flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Importar</span>
            </button>

            {quizzes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const today = new Date().toISOString().slice(0, 10);
                  downloadJson(exportQuizzesJson(), `questionarios-${today}.json`);
                  setFeedback({ type: 'ok', text: `Biblioteca exportada (${quizzes.length} questionário(s)).` });
                }}
                className="btn3d bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 text-sm flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Exportar Todos</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setEditingQuiz(createEmptyQuiz())}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white px-5 py-3 text-sm flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>Novo Questionário</span>
            </button>
          </div>
        </header>

        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-between gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                : 'bg-rose-500/20 border-rose-400 text-rose-100'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-300" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-300" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline opacity-80 hover:opacity-100"
            >
              Fechar
            </button>
          </div>
        )}

        {/* Search & Category Filter */}
        <section className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-5 h-5 text-white/60 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar questionário por título, tema ou disciplina..."
              className="w-full bg-white/15 focus:bg-white/20 text-white placeholder:text-white/60 rounded-2xl pl-12 pr-4 py-3 font-bold outline-none focus:ring-2 ring-yellow-300 transition"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['Todas', ...QUIZ_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                  category === cat
                    ? 'bg-yellow-400 text-[#2b0a5e] shadow'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Quizzes Grid */}
        {loading && quizzes.length === 0 ? (
          <div className="text-center py-16 text-white/80 font-bold">Carregando questionários...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white/10 backdrop-blur rounded-3xl p-12 text-center space-y-4">
            <p className="text-2xl font-black text-white">
              {quizzes.length === 0 ? 'Nenhum questionário criado ainda' : 'Nenhum resultado para esse filtro'}
            </p>
            <p className="text-sm text-white/75 font-semibold max-w-md mx-auto">
              Crie quizzes com perguntas de múltipla escolha ou verdadeiro/falso para engajar a turma em sala!
            </p>
            <button
              type="button"
              onClick={() => setEditingQuiz(createEmptyQuiz())}
              className="btn3d bg-[#d89e00] hover:bg-[#b58400] text-[#2b0a5e] px-6 py-3 font-black inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              <span>Criar Primeiro Questionário</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((quiz) => {
              const duration = estimateQuizDurationSeconds(quiz);
              return (
                <article
                  key={quiz.id}
                  className="bg-white text-[#2b0a5e] rounded-3xl overflow-hidden shadow-[0_8px_0_rgba(0,0,0,0.25)] flex flex-col"
                >
                  {/* Color Banner */}
                  <div
                    className="p-5 text-white flex items-center justify-between gap-3"
                    style={{ backgroundColor: quiz.color }}
                  >
                    <span className="w-14 h-14 rounded-2xl bg-black/20 grid place-items-center text-3xl shadow-inner shrink-0">
                      {quiz.icon}
                    </span>
                    <div className="text-right space-y-1">
                      <span className="inline-block bg-black/25 px-3 py-1 rounded-full text-xs font-black">
                        {quiz.category}
                      </span>
                      <div className="flex items-center justify-end gap-2 text-xs font-bold text-white/90">
                        <span>{quiz.questions.length} pergunta(s)</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDuration(duration)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h2 className="text-xl font-black leading-snug line-clamp-2">{quiz.title}</h2>
                      <p className="text-xs font-semibold text-gray-500 line-clamp-2">
                        {quiz.description || 'Sem descrição adicionada.'}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="space-y-2 pt-2 border-t border-gray-100">
                      <a
                        href={`#/lobby?quiz=${quiz.id}`}
                        className="btn3d w-full bg-[#26890c] hover:bg-[#1f6f0a] text-white py-2.5 px-3 text-sm font-black flex items-center justify-center gap-2 transition"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Jogar ao Vivo</span>
                      </a>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingQuiz(quiz)}
                          className="btn3d bg-[#46178f] hover:bg-[#371173] text-white py-2.5 px-3 text-xs font-black flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewQuiz(quiz)}
                          className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white py-2.5 px-3 text-xs font-black flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Testar</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-1 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const copy = await duplicateQuiz(quiz.id);
                            if (copy) {
                              setFeedback({ type: 'ok', text: `Questionário duplicado como "${copy.title}".` });
                            }
                          }}
                          className="flex-1 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 flex items-center justify-center gap-1"
                          title="Duplicar questionário"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Duplicar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            downloadJson(exportQuizzesJson([quiz]), `quiz-${slugify(quiz.title)}.json`);
                          }}
                          className="flex-1 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 flex items-center justify-center gap-1"
                          title="Exportar este questionário em JSON"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>JSON</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Excluir o questionário "${quiz.title}"?`)) {
                              void deleteQuiz(quiz.id);
                            }
                          }}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50"
                          title="Excluir questionário"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {previewQuiz && <QuizPreviewModal quiz={previewQuiz} onClose={() => setPreviewQuiz(null)} />}
    </div>
  );
}
