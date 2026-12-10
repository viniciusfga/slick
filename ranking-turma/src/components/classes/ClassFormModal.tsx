import { useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, Check, Copy, Trash2, X } from 'lucide-react';
import { CLASS_COLORS, CLASS_ICONS, type ClassRoom } from '../../store';

interface ClassFormModalProps {
  mode: 'create' | 'edit';
  initialClass?: ClassRoom;
  canDelete: boolean;
  onSave: (data: { name: string; color: string; icon: string }) => void;
  onDuplicate?: (includeScores: boolean) => void;
  onToggleArchive?: () => void;
  onDelete?: () => void;
  onClose: () => void;
}

export function ClassFormModal({
  mode,
  initialClass,
  canDelete,
  onSave,
  onDuplicate,
  onToggleArchive,
  onDelete,
  onClose,
}: ClassFormModalProps) {
  const [name, setName] = useState(initialClass?.name ?? '');
  const [color, setColor] = useState(initialClass?.color ?? CLASS_COLORS[0].value);
  const [icon, setIcon] = useState(initialClass?.icon ?? CLASS_ICONS[0]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    onSave({ name: clean, color, icon });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white text-[#2b0a5e] rounded-3xl p-6 w-full max-w-lg shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl grid place-items-center text-2xl shadow-md"
              style={{ backgroundColor: color }}
            >
              {icon}
            </div>
            <div>
              <h2 className="text-2xl font-black">
                {mode === 'create' ? 'Nova Turma' : 'Configurar Turma'}
              </h2>
              <p className="text-xs font-bold text-gray-400">
                {mode === 'create'
                  ? 'Crie um ranking separado para outra sala ou disciplina'
                  : `${initialClass?.students.length ?? 0} aluno(s) cadastrado(s)`}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="class-name-input" className="text-xs font-black uppercase tracking-wider text-gray-500">
              Nome da Turma
            </label>
            <input
              id="class-name-input"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 6º Ano A — Matemática"
              className="w-full bg-gray-100 focus:bg-white border-2 border-transparent focus:border-[#46178f] rounded-xl px-4 py-3 font-bold text-lg outline-none transition"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-gray-500 block">
              Cor da Turma
            </span>
            <div className="flex flex-wrap gap-2">
              {CLASS_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.value)}
                  title={c.label}
                  className={`w-10 h-10 rounded-xl grid place-items-center transition hover:scale-110 ${
                    color === c.value ? 'ring-4 ring-offset-2 ring-[#2b0a5e]' : ''
                  }`}
                  style={{ backgroundColor: c.value }}
                >
                  {color === c.value && <Check className="w-5 h-5 text-white stroke-[3]" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-gray-500 block">
              Ícone
            </span>
            <div className="grid grid-cols-6 gap-2">
              {CLASS_ICONS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setIcon(em)}
                  className={`h-11 rounded-xl text-2xl grid place-items-center transition ${
                    icon === em
                      ? 'bg-[#46178f]/15 ring-2 ring-[#46178f] scale-105'
                      : 'bg-gray-100 hover:bg-gray-200'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="btn3d flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 font-bold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="btn3d flex-1 bg-[#26890c] hover:bg-[#1f6f0a] disabled:opacity-40 text-white py-3 font-black"
            >
              {mode === 'create' ? 'Criar Turma' : 'Salvar Alterações'}
            </button>
          </div>
        </form>

        {mode === 'edit' && initialClass && (
          <div className="pt-4 border-t border-gray-100 space-y-2.5">
            <p className="text-xs font-black uppercase tracking-wider text-gray-400">
              Ações da Turma
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onDuplicate && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicate(false);
                      onClose();
                    }}
                    className="btn3d bg-gray-100 hover:bg-gray-200 text-[#2b0a5e] py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Duplicar (pontos zerados)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicate(true);
                      onClose();
                    }}
                    className="btn3d bg-gray-100 hover:bg-gray-200 text-[#2b0a5e] py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Duplicar (com pontos)</span>
                  </button>
                </>
              )}

              {onToggleArchive && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleArchive();
                    onClose();
                  }}
                  className="btn3d bg-amber-100 hover:bg-amber-200 text-amber-900 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  {initialClass.archived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4" />
                      <span>Desarquivar Turma</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>Arquivar Turma</span>
                    </>
                  )}
                </button>
              )}

              {onDelete && (
                <button
                  type="button"
                  disabled={!canDelete}
                  onClick={() => {
                    if (confirm(`Excluir definitivamente a turma "${initialClass.name}" e todos os seus alunos?`)) {
                      onDelete();
                      onClose();
                    }
                  }}
                  title={canDelete ? 'Excluir esta turma' : 'Mantenha pelo menos 1 turma ativa'}
                  className="btn3d bg-rose-100 hover:bg-rose-200 disabled:opacity-40 disabled:cursor-not-allowed text-rose-700 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir Turma</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
