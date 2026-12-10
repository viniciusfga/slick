import { useMemo, useState, type FormEvent } from 'react';
import { ListPlus, UserPlus, X } from 'lucide-react';
import { parseBulkStudentNames, type Student } from '../../store';

interface BulkStudentsModalProps {
  className: string;
  existingStudents: Student[];
  onImport: (names: string[]) => number;
  onClose: () => void;
}

export function BulkStudentsModal({
  className,
  existingStudents,
  onImport,
  onClose,
}: BulkStudentsModalProps) {
  const [text, setText] = useState('');

  const preview = useMemo(() => {
    const parsed = parseBulkStudentNames(text);
    const existingSet = new Set(existingStudents.map((s) => s.name.trim().toLowerCase()));
    const seen = new Set<string>();
    const toAdd: string[] = [];
    let skipped = 0;

    for (const name of parsed) {
      const key = name.toLowerCase();
      if (existingSet.has(key) || seen.has(key)) {
        skipped += 1;
      } else {
        seen.add(key);
        toAdd.push(name);
      }
    }

    return { toAdd, skipped };
  }, [text, existingStudents]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (preview.toAdd.length === 0) return;
    onImport(preview.toAdd);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#2b0a5e] rounded-3xl p-6 w-full max-w-xl shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#1368ce] text-white grid place-items-center">
              <ListPlus className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black">Importar Lista de Alunos</h2>
              <p className="text-xs font-bold text-gray-500">Turma: {className}</p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="bulk-students-textarea" className="text-xs font-black uppercase tracking-wider text-gray-500">
              Cole os nomes (1 por linha ou separados por vírgula)
            </label>
            <textarea
              id="bulk-students-textarea"
              autoFocus
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'Ana Clara\nBruno Henrique\nCarlos Eduardo\nDaniela Silva'}
              className="w-full bg-gray-100 focus:bg-white border-2 border-transparent focus:border-[#46178f] rounded-2xl p-4 font-semibold text-base outline-none transition resize-y"
            />
            <p className="text-xs text-gray-500 font-semibold">
              Números de chamada no início da linha (ex: &ldquo;1. Ana&rdquo;) são removidos automaticamente e cada aluno recebe um avatar variado.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 rounded-2xl px-4 py-3 text-xs font-extrabold">
            <span className="text-emerald-700">
              {preview.toAdd.length} aluno(s) novo(s) pronto(s) para adicionar
            </span>
            {preview.skipped > 0 && (
              <span className="text-amber-700">{preview.skipped} duplicado(s) ignorado(s)</span>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn3d flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={preview.toAdd.length === 0}
              className="btn3d flex-1 bg-[#26890c] hover:bg-[#1f6f0a] disabled:opacity-40 text-white py-3 font-black flex items-center justify-center gap-2"
            >
              <UserPlus className="w-5 h-5" />
              <span>Adicionar {preview.toAdd.length > 0 ? `(${preview.toAdd.length})` : ''}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
