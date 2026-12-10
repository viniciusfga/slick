import { useMemo, useState, type FormEvent } from 'react';
import {
  BookOpenCheck,
  Check,
  Eye,
  EyeOff,
  ListPlus,
  Minus,
  Monitor,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { computeRankedPositions, type Store, type Student } from './store';
import { AVATARS, CATS } from './avatars';
import { AnimatedNumber, Avatar, Shapes } from './ui';
import { ClassBar } from './components/classes/ClassBar';
import { ClassFormModal } from './components/classes/ClassFormModal';
import { BulkStudentsModal } from './components/classes/BulkStudentsModal';
import { BackupModal } from './components/classes/BackupModal';
import { ClassHistoryModal } from './components/classes/ClassHistoryModal';

const QUICK = [
  { v: 10, c: 'bg-[#26890c]' },
  { v: 50, c: 'bg-[#1368ce]' },
  { v: 100, c: 'bg-[#d89e00]' },
  { v: 500, c: 'bg-[#c77dff]' },
  { v: -100, c: 'bg-[#e21b3c]' },
];

const CLASS_QUICK_BONUS = [
  { v: 10, c: 'bg-[#26890c]' },
  { v: 50, c: 'bg-[#1368ce]' },
  { v: 100, c: 'bg-[#d89e00]' },
];

function AvatarPicker({ value, onPick, onClose }: { value: string; onPick: (id: string) => void; onClose: () => void }) {
  const [cat, setCat] = useState(CATS[0]);
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white text-[#2b0a5e] rounded-3xl p-6 w-full max-w-3xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-black">Escolha um avatar</h2>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100">
            <X />
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mb-5">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`btn3d px-4 py-2 ${cat === c ? 'bg-[#46178f] text-white' : 'bg-gray-100'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-4 max-h-[55vh] overflow-y-auto p-2">
          {AVATARS.filter((a) => a.cat === cat).map((a) => (
            <button
              key={a.id}
              onClick={() => {
                onPick(a.id);
                onClose();
              }}
              className={`rounded-full transition hover:scale-110 ${
                value === a.id ? 'ring-4 ring-[#46178f] ring-offset-2' : ''
              }`}
            >
              <Avatar id={a.id} size={80} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function StudentCard({
  s,
  pos,
  onScore,
  onRename,
  onAvatar,
  onToggleHidden,
  onDelete,
}: {
  s: Student;
  pos: number | null;
  onScore: (fn: (n: number) => number) => void;
  onRename: (n: string) => void;
  onAvatar: () => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(s.name);
  const [amt, setAmt] = useState('');
  const n = parseInt(amt) || 0;

  return (
    <div
      className={`bg-white text-[#2b0a5e] rounded-3xl p-4 shadow-[0_6px_0_rgba(0,0,0,.25)] flex flex-col lg:flex-row lg:items-center gap-4 transition-all ${
        s.hidden ? 'opacity-85 ring-2 ring-amber-400/80 bg-amber-50/30' : ''
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div
          className={`w-11 h-11 rounded-xl ${
            s.hidden ? 'bg-amber-500 text-white' : 'bg-[#46178f] text-white'
          } grid place-items-center font-black text-lg shrink-0`}
          title={s.hidden ? 'Oculto do ranking' : `Posição: ${pos}º`}
        >
          {s.hidden ? <EyeOff className="w-5 h-5" /> : pos}
        </div>
        <button onClick={onAvatar} className="relative group" title="Trocar avatar">
          <Avatar id={s.avatar} size={64} />
          <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 grid place-items-center transition">
            <Pencil className="text-white w-5" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          {edit ? (
            <form
              className="flex gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) onRename(name.trim());
                setEdit(false);
              }}
            >
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="border-2 border-[#46178f] rounded-lg px-2 py-1 font-bold w-full"
              />
              <button className="p-2 bg-green-500 text-white rounded-lg">
                <Check className="w-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  setName(s.name);
                  setEdit(true);
                }}
                className="flex items-center gap-2 text-xl font-black truncate hover:text-[#1368ce]"
              >
                {s.name} <Pencil className="w-4 opacity-40" />
              </button>
              {s.hidden && (
                <span className="text-xs bg-amber-100 text-amber-800 font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                  <EyeOff className="w-3 h-3" /> Oculto no ranking
                </span>
              )}
            </div>
          )}
          <div className="text-3xl font-black tabular-nums">
            <AnimatedNumber value={s.score} /> <span className="text-sm text-gray-400">pts</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {QUICK.map((q) => (
          <button
            key={q.v}
            onClick={() => onScore((x) => x + q.v)}
            className={`btn3d ${q.c} text-white px-3 py-2 min-w-14`}
          >
            {q.v > 0 ? `+${q.v}` : q.v}
          </button>
        ))}
        <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
          <input
            value={amt}
            onChange={(e) => setAmt(e.target.value.replace(/\D/g, ''))}
            placeholder="Valor"
            className="w-20 bg-white rounded-lg px-2 py-2 font-bold text-center outline-none focus:ring-2 ring-[#46178f]"
          />
          <button
            disabled={!n}
            onClick={() => {
              onScore((x) => x + n);
              setAmt('');
            }}
            className="p-2 rounded-lg bg-green-500 text-white disabled:opacity-40"
            title="Adicionar"
          >
            <Plus className="w-4" />
          </button>
          <button
            disabled={!n}
            onClick={() => {
              onScore((x) => x - n);
              setAmt('');
            }}
            className="p-2 rounded-lg bg-red-500 text-white disabled:opacity-40"
            title="Remover"
          >
            <Minus className="w-4" />
          </button>
          <button
            disabled={amt === ''}
            onClick={() => {
              onScore(() => n);
              setAmt('');
            }}
            className="px-2 py-2 rounded-lg bg-[#46178f] text-white text-sm font-bold disabled:opacity-40"
            title="Definir pontuação"
          >
            Definir
          </button>
        </div>
        <button
          onClick={onToggleHidden}
          className={`p-3 rounded-xl transition ${
            s.hidden
              ? 'text-amber-700 bg-amber-100 hover:bg-amber-200'
              : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
          }`}
          title={s.hidden ? 'Aluno oculto do ranking (clique para reexibir)' : 'Ocultar aluno do ranking'}
        >
          {s.hidden ? <EyeOff className="w-5 h-5 text-amber-600" /> : <Eye className="w-5 h-5" />}
        </button>
        <button
          onClick={() => confirm(`Excluir ${s.name}?`) && onDelete()}
          className="p-3 rounded-xl text-red-500 hover:bg-red-50"
          title="Excluir"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

export default function Admin({
  classes,
  activeClass,
  state,
  syncStatus,
  forceSync,
  update,
  selectClass,
  createClass,
  updateClass,
  duplicateClass,
  deleteClass,
  resetClassScores,
  addScoreToAll,
  bulkAddStudents,
  exportBackupJson,
  importBackupJson,
  exportClassCsv,
  uid,
  quizCount = 0,
}: Store & { quizCount?: number }) {
  const [picker, setPicker] = useState<string | null>(null); // 'new' ou id do aluno
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('m-0');
  const [classModal, setClassModal] = useState<'create' | 'edit' | null>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const ranked = useMemo(() => computeRankedPositions(state.students), [state.students]);
  const visibleStudentsCount = useMemo(
    () => state.students.filter((s) => !s.hidden).length,
    [state.students]
  );

  const edit = (id: string, patch: (s: Student) => Partial<Student>) =>
    update((st) => ({ ...st, students: st.students.map((x) => (x.id === id ? { ...x, ...patch(x) } : x)) }));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    update((st) => ({
      ...st,
      students: [...st.students, { id: uid(), name: newName.trim(), avatar: newAvatar, score: 0 }],
    }));
    setNewName('');
  };

  const pickerValue = picker === 'new' ? newAvatar : state.students.find((s) => s.id === picker)?.avatar ?? '';

  return (
    <div className="min-h-screen relative p-4 md:p-8">
      <Shapes />
      <div className="relative max-w-6xl mx-auto space-y-5">
        <header className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setClassModal('edit')}
              className="w-14 h-14 rounded-2xl grid place-items-center text-3xl shrink-0 shadow-[0_5px_0_rgba(0,0,0,.25)] border-2 border-white/40 hover:scale-105 transition"
              style={{ backgroundColor: activeClass.color }}
              title="Alterar ícone e cor da turma"
            >
              {activeClass.icon}
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-white/70 font-bold text-sm uppercase tracking-widest">
                Painel do professor {activeClass.archived ? '• Arquivada' : ''}
              </p>
              <input
                value={state.className}
                onChange={(e) => update((s) => ({ ...s, className: e.target.value }))}
                className="bg-transparent text-3xl sm:text-4xl font-black outline-none border-b-4 border-transparent focus:border-white/50 w-full max-w-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="#/questionarios"
              className="btn3d bg-[#1368ce] hover:bg-[#0f54a8] text-white px-4 py-3 flex items-center gap-2 transition"
            >
              <BookOpenCheck className="w-5" />
              <span>Questionários</span>
              {quizCount > 0 && (
                <span className="bg-black/25 px-2 py-0.5 rounded-full text-xs font-black">
                  {quizCount}
                </span>
              )}
            </a>
            <a
              href="#/lobby"
              className="btn3d bg-[#e21b3c] hover:bg-[#c41532] text-white px-5 py-3 flex items-center gap-2 transition"
            >
              <Users className="w-5" /> Criar Sala ao Vivo
            </a>
            <button
              onClick={() => window.open('#/projetor', 'projetor')}
              className="btn3d bg-[#26890c] hover:bg-[#1f6f0a] px-5 py-3 flex items-center gap-2 transition"
            >
              <Monitor className="w-5" /> Abrir projetor
            </button>
          </div>
        </header>

        {/* Barra de seleção e gerenciamento de turmas */}
        <ClassBar
          classes={classes}
          activeClass={activeClass}
          syncStatus={syncStatus}
          onForceSync={forceSync}
          onSelect={selectClass}
          onCreateNew={() => setClassModal('create')}
          onEditActive={() => setClassModal('edit')}
          onOpenHistory={() => setShowHistoryModal(true)}
          onOpenBackup={() => setShowBackupModal(true)}
        />

        {/* Cadastro de aluno individual + importação de lista */}
        <form onSubmit={add} className="bg-white/10 backdrop-blur rounded-3xl p-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setPicker('new')} className="relative group" title="Escolher avatar">
            <Avatar id={newAvatar} size={64} />
            <span className="absolute -bottom-1 -right-1 bg-white text-[#46178f] rounded-full p-1">
              <Pencil className="w-3 h-3" />
            </span>
          </button>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome do novo aluno"
            className="flex-1 min-w-48 bg-white text-[#2b0a5e] rounded-xl px-4 py-3 text-lg font-bold outline-none focus:ring-4 ring-yellow-300"
          />
          <button className="btn3d bg-[#d89e00] hover:bg-[#b58400] px-5 py-3 flex items-center gap-2">
            <UserPlus className="w-5" /> Cadastrar
          </button>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="btn3d bg-white/15 hover:bg-white/25 text-white px-4 py-3 flex items-center gap-2 text-sm"
            title="Colar vários nomes de uma vez"
          >
            <ListPlus className="w-5" /> Importar Lista
          </button>
        </form>

        {/* Ações rápidas em lote para a turma */}
        {state.students.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white/10 backdrop-blur rounded-2xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-white/80 flex items-center gap-1.5 mr-1">
                <Sparkles className="w-4 h-4 text-yellow-300" />
                Pontuar turma toda ({visibleStudentsCount}):
              </span>
              {CLASS_QUICK_BONUS.map((b) => (
                <button
                  key={b.v}
                  type="button"
                  disabled={visibleStudentsCount === 0}
                  onClick={() => addScoreToAll(b.v)}
                  className={`btn3d ${b.c} disabled:opacity-40 text-white px-3 py-1.5 text-xs`}
                >
                  +{b.v} todos
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                if (confirm(`Zerar a pontuação de todos os alunos da turma "${activeClass.name}"?`)) {
                  resetClassScores(activeClass.id);
                }
              }}
              className="btn3d bg-white/15 hover:bg-rose-600/80 text-white px-3.5 py-1.5 text-xs flex items-center gap-1.5 transition"
              title="Zerar apenas as pontuações mantendo os alunos cadastrados"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Zerar Pontos da Turma</span>
            </button>
          </div>
        )}

        {/* Lista de alunos */}
        <div className="space-y-3">
          {ranked.map(({ student: s, pos }) => (
            <StudentCard
              key={s.id}
              s={s}
              pos={pos}
              onScore={(fn) => edit(s.id, (x) => ({ score: Math.max(0, fn(x.score)) }))}
              onRename={(name) => edit(s.id, () => ({ name }))}
              onAvatar={() => setPicker(s.id)}
              onToggleHidden={() => edit(s.id, (x) => ({ hidden: !x.hidden }))}
              onDelete={() => update((st) => ({ ...st, students: st.students.filter((x) => x.id !== s.id) }))}
            />
          ))}
          {!ranked.length && (
            <div className="text-center bg-white/10 backdrop-blur rounded-3xl py-12 px-4 space-y-3">
              <p className="text-xl font-black text-white">Nenhum aluno cadastrado nesta turma ainda.</p>
              <p className="text-sm text-white/75 font-semibold">
                Cadastre um aluno acima ou clique em <strong>Importar Lista</strong> para colar a chamada inteira.
              </p>
            </div>
          )}
        </div>
      </div>

      {picker && (
        <AvatarPicker
          value={pickerValue}
          onClose={() => setPicker(null)}
          onPick={(id) => (picker === 'new' ? setNewAvatar(id) : edit(picker, () => ({ avatar: id })))}
        />
      )}

      {classModal && (
        <ClassFormModal
          mode={classModal}
          initialClass={classModal === 'edit' ? activeClass : undefined}
          canDelete={classes.length > 1}
          onSave={(data) => {
            if (classModal === 'create') {
              createClass(data);
            } else {
              updateClass(activeClass.id, data);
            }
          }}
          onDuplicate={
            classModal === 'edit' ? (includeScores) => duplicateClass(activeClass.id, includeScores) : undefined
          }
          onToggleArchive={
            classModal === 'edit'
              ? () => updateClass(activeClass.id, { archived: !activeClass.archived })
              : undefined
          }
          onDelete={classModal === 'edit' ? () => deleteClass(activeClass.id) : undefined}
          onClose={() => setClassModal(null)}
        />
      )}

      {showBulkModal && (
        <BulkStudentsModal
          className={activeClass.name}
          existingStudents={state.students}
          onImport={(names) => bulkAddStudents(names, activeClass.id)}
          onClose={() => setShowBulkModal(false)}
        />
      )}

      {showBackupModal && (
        <BackupModal
          classes={classes}
          activeClass={activeClass}
          onExportJson={exportBackupJson}
          onExportCsv={exportClassCsv}
          onImportJson={importBackupJson}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {showHistoryModal && (
        <ClassHistoryModal
          activeClass={activeClass}
          onClose={() => setShowHistoryModal(false)}
        />
      )}
    </div>
  );
}
