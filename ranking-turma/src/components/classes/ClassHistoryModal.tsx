import { useEffect, useState } from 'react';
import { Calendar, Eye, FileDown, History, Loader2, Trash2, Users, X } from 'lucide-react';
import type { ClassRoom } from '../../store';
import type { QuizHistoryEntry } from '../../types/lobby';
import { getServerBaseUrl } from '../../services/socket';
import { exportQuizReportPdf } from '../../services/reportPdf';
import { QuizReportView } from '../quiz/QuizReportView';

interface ClassHistoryModalProps {
  activeClass: ClassRoom;
  onClose: () => void;
}

export function ClassHistoryModal({ activeClass, onClose }: ClassHistoryModalProps) {
  const [entries, setEntries] = useState<QuizHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyCurrentClass, setOnlyCurrentClass] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<QuizHistoryEntry | null>(null);

  useEffect(() => {
    let active = true;
    const url = onlyCurrentClass
      ? `${getServerBaseUrl()}/api/history?classId=${encodeURIComponent(activeClass.id)}`
      : `${getServerBaseUrl()}/api/history`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setEntries(Array.isArray(data?.entries) ? data.entries : []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setEntries([]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeClass.id, onlyCurrentClass]);

  const handleDelete = async (id: string) => {
    if (!confirm('Remover este relatório do histórico?')) return;
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/history/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setEntries((prev) => prev.filter((e) => e.id !== id));
      }
    } catch {}
  };

  if (selectedEntry) {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#2b0a5e]/95 backdrop-blur-md overflow-y-auto p-4 md:p-8"
        onClick={() => setSelectedEntry(null)}
      >
        <div className="max-w-6xl mx-auto" onClick={(e) => e.stopPropagation()}>
          <QuizReportView
            report={selectedEntry.report}
            readOnlyHistory
            savedClassName={selectedEntry.className}
            onClose={() => setSelectedEntry(null)}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#2b0a5e] rounded-3xl p-6 w-full max-w-2xl shadow-2xl space-y-5 max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#46178f] text-white grid place-items-center">
              <History className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black">Histórico de Relatórios</h2>
              <p className="text-xs font-bold text-gray-500">
                Resultados de questionários salvos no servidor
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-100"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setOnlyCurrentClass(true);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition ${
              onlyCurrentClass ? 'bg-white text-[#2b0a5e] shadow' : 'text-gray-500'
            }`}
          >
            Apenas &ldquo;{activeClass.name}&rdquo;
          </button>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setOnlyCurrentClass(false);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold transition ${
              !onlyCurrentClass ? 'bg-white text-[#2b0a5e] shadow' : 'text-gray-500'
            }`}
          >
            Todas as Turmas
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <div className="py-12 text-center text-gray-400 font-bold flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Carregando histórico...
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-black text-lg text-gray-500">Nenhum relatório salvo ainda</p>
              <p className="text-xs font-semibold text-gray-400 max-w-sm mx-auto">
                Ao finalizar um Quiz ao Vivo, clique em &ldquo;Salvar no Histórico&rdquo; para guardar o desempenho completo da turma aqui.
              </p>
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="border-2 border-gray-100 hover:border-[#46178f]/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-11 h-11 rounded-xl grid place-items-center text-2xl shrink-0"
                    style={{ backgroundColor: entry.report.quizColor }}
                  >
                    {entry.report.quizIcon}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-black text-base truncate">{entry.report.quizTitle}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-gray-500 mt-0.5">
                      <span>{entry.className}</span>
                      <span>•</span>
                      <span className="text-emerald-700">{entry.report.accuracyRate}% acertos</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> {entry.report.totalParticipants}
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(entry.savedAt).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedEntry(entry)}
                    className="btn3d bg-[#46178f] hover:bg-[#371173] text-white px-3 py-2 text-xs font-black flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Abrir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => exportQuizReportPdf(entry.report, entry.className)}
                    className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white px-3 py-2 text-xs font-black flex items-center gap-1"
                    title="Exportar em PDF"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50"
                    title="Excluir do histórico"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
