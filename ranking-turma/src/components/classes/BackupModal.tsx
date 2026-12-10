import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import type { ClassRoom } from '../../store';

interface BackupModalProps {
  classes: ClassRoom[];
  activeClass: ClassRoom;
  onExportJson: () => string;
  onExportCsv: (classId?: string) => string;
  onImportJson: (
    rawJson: string,
    mode: 'replace' | 'merge'
  ) => { ok: true; importedClasses: number; importedStudents: number } | { ok: false; error: string };
  onClose: () => void;
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'turma';
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BackupModal({
  classes,
  activeClass,
  onExportJson,
  onExportCsv,
  onImportJson,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const totalStudents = classes.reduce((sum, c) => sum + c.students.length, 0);

  const handleDownloadJson = () => {
    const today = new Date().toISOString().slice(0, 10);
    const json = onExportJson();
    downloadFile(json, `ranking-turma-backup-${today}.json`, 'application/json;charset=utf-8');
    setFeedback({
      type: 'ok',
      text: `Backup salvo com ${classes.length} turma(s) e ${totalStudents} aluno(s).`,
    });
  };

  const handleDownloadCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    const csv = onExportCsv(activeClass.id);
    downloadFile(
      csv,
      `ranking-${slugify(activeClass.name)}-${today}.csv`,
      'text/csv;charset=utf-8'
    );
    setFeedback({
      type: 'ok',
      text: `Planilha CSV da turma "${activeClass.name}" baixada com sucesso.`,
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (
      importMode === 'replace' &&
      !confirm('Substituir TODAS as turmas atuais pelos dados deste arquivo de backup?')
    ) {
      return;
    }

    try {
      const content = await file.text();
      const result = onImportJson(content, importMode);
      if (result.ok) {
        setFeedback({
          type: 'ok',
          text: `Backup importado (${importMode === 'merge' ? 'mesclado' : 'substituído'}): ${result.importedClasses} turma(s) e ${result.importedStudents} aluno(s).`,
        });
      } else {
        setFeedback({ type: 'err', text: result.error });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível ler o arquivo selecionado.' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#2b0a5e] rounded-3xl p-6 w-full max-w-xl shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#46178f] text-white grid place-items-center">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black">Backups & Exportação</h2>
              <p className="text-xs font-bold text-gray-500">
                {classes.length} turma(s) • {totalStudents} aluno(s) no total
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

        {feedback && (
          <div
            className={`flex items-center gap-2.5 p-3.5 rounded-2xl text-sm font-bold border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Seção Exportar */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">
            Exportar Dados
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white p-4 text-left flex items-start gap-3"
            >
              <Download className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-sm">Backup Completo (.json)</div>
                <div className="text-xs text-white/80 font-semibold mt-0.5">
                  Salva todas as turmas, alunos e pontuações
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] text-white p-4 text-left flex items-start gap-3"
            >
              <FileSpreadsheet className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-black text-sm">Planilha da Turma (.csv)</div>
                <div className="text-xs text-white/80 font-semibold mt-0.5">
                  Ranking de &ldquo;{activeClass.name}&rdquo; para Excel
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Seção Importar */}
        <div className="space-y-3 pt-4 border-t border-gray-100">
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">
            Restaurar / Importar Backup (.json)
          </h3>

          <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1.5 rounded-2xl">
            <button
              type="button"
              onClick={() => setImportMode('merge')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold transition ${
                importMode === 'merge'
                  ? 'bg-white text-[#2b0a5e] shadow'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Mesclar (adicionar turmas)
            </button>
            <button
              type="button"
              onClick={() => setImportMode('replace')}
              className={`py-2 px-3 rounded-xl text-xs font-extrabold transition ${
                importMode === 'replace'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Substituir todas as turmas
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn3d w-full bg-[#d89e00] hover:bg-[#b58400] text-[#2b0a5e] py-3.5 px-4 font-black text-sm flex items-center justify-center gap-2"
          >
            <Upload className="w-5 h-5" />
            <span>Selecionar Arquivo de Backup (.json)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
