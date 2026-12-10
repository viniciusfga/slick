import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import { Cloud, CloudOff, Crown, Maximize, Minimize, Settings } from 'lucide-react';
import { computeRankedPositions, type Store, type Student } from './store';
import { AnimatedNumber, Avatar, Shapes, useDelta } from './ui';

const MEDAL = [
  { bg: 'from-yellow-300 to-amber-500', h: 'h-64', ring: '#ffd93d', size: 150 },
  { bg: 'from-slate-200 to-slate-400', h: 'h-48', ring: '#e2e8f0', size: 120 },
  { bg: 'from-orange-300 to-orange-600', h: 'h-36', ring: '#fb923c', size: 110 },
];

function readPinnedClassId(): string | null {
  try {
    const hash = window.location.hash;
    const qIndex = hash.indexOf('?');
    if (qIndex === -1) return null;
    return new URLSearchParams(hash.slice(qIndex)).get('turma');
  } catch {
    return null;
  }
}

function Delta({ score }: { score: number }) {
  const d = useDelta(score);
  return (
    <AnimatePresence>
      {d && (
        <motion.div
          key={d.k}
          initial={{ opacity: 0, y: 10, scale: 0.5 }}
          animate={{ opacity: 1, y: -30, scale: 1.1 }}
          exit={{ opacity: 0, y: -60 }}
          className={`absolute -top-2 right-2 z-20 px-3 py-1 rounded-full text-2xl font-black shadow-lg ${
            d.v > 0 ? 'bg-green-500' : 'bg-red-500'
          }`}
        >
          {d.v > 0 ? '+' : ''}
          {d.v.toLocaleString('pt-BR')}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Podium({ s, slot, rankPos }: { s: Student; slot: number; rankPos: number }) {
  const m = MEDAL[Math.min(slot, 2)];
  return (
    <motion.div
      layout
      layoutId={s.id}
      transition={{ type: 'spring', stiffness: 200, damping: 22 }}
      className="flex flex-col items-center w-64 relative"
    >
      <Delta score={s.score} />
      {rankPos === 1 && <Crown className="w-16 h-16 text-yellow-300 fill-yellow-300 shine mb-1" />}
      <Avatar id={s.avatar} size={m.size} className={rankPos === 1 ? 'shine' : ''} />
      <div className="mt-3 text-3xl font-black truncate max-w-full drop-shadow">{s.name}</div>
      <div className="text-4xl font-black text-yellow-200 tabular-nums drop-shadow">
        <AnimatedNumber value={s.score} />
      </div>
      <div
        className={`mt-3 w-full ${m.h} rounded-t-3xl bg-gradient-to-b ${m.bg} grid place-items-start justify-center pt-4 shadow-[inset_0_-12px_0_rgba(0,0,0,.2)]`}
      >
        <span className="text-7xl font-black text-white/90 drop-shadow-[0_4px_0_rgba(0,0,0,.25)]">{rankPos}º</span>
      </div>
    </motion.div>
  );
}

function Row({ s, pos }: { s: Student; pos: number }) {
  return (
    <motion.div
      layout
      layoutId={s.id}
      transition={{ type: 'spring', stiffness: 200, damping: 22 }}
      className="relative flex items-center gap-4 bg-white text-[#2b0a5e] rounded-2xl px-4 py-3 shadow-[0_6px_0_rgba(0,0,0,.25)]"
    >
      <Delta score={s.score} />
      <div className="w-14 h-14 rounded-xl bg-[#46178f] text-white grid place-items-center text-2xl font-black">
        {pos}
      </div>
      <Avatar id={s.avatar} size={64} />
      <div className="flex-1 text-3xl font-black truncate">{s.name}</div>
      <div className="text-4xl font-black tabular-nums">
        <AnimatedNumber value={s.score} />
      </div>
    </motion.div>
  );
}

export default function Projector({ classes, activeClass, syncStatus, getClassById, selectClass }: Store) {
  const [pinnedClassId, setPinnedClassId] = useState<string | null>(readPinnedClassId);

  useEffect(() => {
    const onHash = () => setPinnedClassId(readPinnedClassId());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const targetClass = pinnedClassId ? getClassById(pinnedClassId) : activeClass;

  const ranked = useMemo(() => {
    return computeRankedPositions(targetClass.students.filter((s) => !s.hidden));
  }, [targetClass.students]);

  const top = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const order = [1, 0, 2].filter((i) => top[i]);
  const [fs, setFs] = useState(false);
  const [show, setShow] = useState(true);

  const toggleFs = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

  useEffect(() => {
    let t = setTimeout(() => setShow(false), 2500);
    const move = () => {
      setShow(true);
      clearTimeout(t);
      t = setTimeout(() => setShow(false), 2500);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') toggleFs();
    };
    const fsc = () => setFs(!!document.fullscreenElement);
    addEventListener('mousemove', move);
    addEventListener('keydown', key);
    document.addEventListener('fullscreenchange', fsc);
    return () => {
      clearTimeout(t);
      removeEventListener('mousemove', move);
      removeEventListener('keydown', key);
      document.removeEventListener('fullscreenchange', fsc);
    };
  }, []);

  const activeClasses = classes.filter((c) => !c.archived || c.id === targetClass.id);

  return (
    <div className={`min-h-screen relative overflow-y-auto overflow-x-hidden p-8 ${show ? '' : 'cursor-none'}`}>
      <Shapes />
      <div
        className={`fixed top-4 right-4 z-50 flex items-center gap-2 transition-opacity duration-500 ${
          show ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={`px-3 py-2.5 rounded-xl backdrop-blur text-xs font-extrabold flex items-center gap-1.5 ${
            syncStatus === 'synced'
              ? 'bg-emerald-500/30 text-emerald-100'
              : 'bg-amber-500/30 text-amber-100'
          }`}
          title={
            syncStatus === 'synced'
              ? 'Sincronizado em tempo real com o servidor'
              : 'Sem conexão com o servidor (exibindo cache local)'
          }
        >
          {syncStatus === 'synced' ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
          <span className="hidden sm:inline">{syncStatus === 'synced' ? 'Ao vivo' : 'Offline'}</span>
        </div>
        {activeClasses.length > 1 && (
          <select
            value={targetClass.id}
            onChange={(e) => {
              const nextId = e.target.value;
              selectClass(nextId);
              if (pinnedClassId) {
                window.location.hash = `#/projetor?turma=${nextId}`;
              }
            }}
            className="btn3d bg-white/20 backdrop-blur text-white px-3 py-2.5 text-sm font-bold outline-none cursor-pointer"
            title="Trocar turma exibida no projetor"
          >
            {activeClasses.map((c) => (
              <option key={c.id} value={c.id} className="text-[#2b0a5e]">
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        )}
        <button onClick={toggleFs} className="btn3d bg-white/20 backdrop-blur p-3" title="Tela cheia (F)">
          {fs ? <Minimize /> : <Maximize />}
        </button>
        <a href="#/" className="btn3d bg-white/20 backdrop-blur p-3" title="Painel">
          <Settings />
        </a>
      </div>

      <h1 className="relative text-center text-5xl xl:text-7xl font-black tracking-tight drop-shadow-[0_6px_0_rgba(0,0,0,.3)] mb-6 flex items-center justify-center gap-4 flex-wrap">
        <span
          className="w-16 h-16 xl:w-20 xl:h-20 rounded-3xl inline-grid place-items-center text-4xl xl:text-5xl shadow-lg border-4 border-white/30"
          style={{ backgroundColor: targetClass.color }}
        >
          {targetClass.icon}
        </span>
        <span>{targetClass.name}</span>
      </h1>

      {ranked.length === 0 ? (
        <div className="relative text-center py-24 space-y-3">
          <p className="text-4xl font-black text-white/90">Nenhum aluno visível no ranking</p>
          <p className="text-xl font-bold text-white/60">Cadastre alunos no Painel do Professor para começar!</p>
        </div>
      ) : (
        <LayoutGroup>
          <div className="relative flex justify-center items-end gap-6 mb-10">
            {order.map((i) => (
              <Podium key={top[i].student.id} s={top[i].student} slot={i} rankPos={top[i].pos ?? i + 1} />
            ))}
          </div>
          <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-7xl mx-auto pb-8">
            {rest.map((item, i) => (
              <Row key={item.student.id} s={item.student} pos={item.pos ?? i + 4} />
            ))}
          </div>
        </LayoutGroup>
      )}
    </div>
  );
}
