import { useEffect, useRef, useState } from 'react';
import { getAvatar } from './avatars';

export function Avatar({ id, size = 64, className = '' }: { id: string; size?: number; className?: string }) {
  const a = getAvatar(id);
  return (
    <div className={`rounded-full grid place-items-center overflow-hidden shrink-0 border-4 border-white/90 ${className}`}
      style={{ width: size, height: size, background: a.bg, boxShadow: 'inset 0 -8px 0 rgba(0,0,0,.2), 0 6px 0 rgba(0,0,0,.25)' }}>
      {a.src ? <img src={a.src} alt="" className="w-[92%] h-[92%] mt-[8%]" draggable={false} />
             : <span style={{ fontSize: size * 0.58, lineHeight: 1 }}>{a.emoji}</span>}
    </div>
  );
}

export function AnimatedNumber({ value }: { value: number }) {
  const [d, setD] = useState(value);
  const cur = useRef(value);
  useEffect(() => {
    const from = cur.current, t0 = performance.now(); let r = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 900), v = Math.round(from + (value - from) * (1 - (1 - p) ** 3));
      cur.current = v; setD(v); if (p < 1) r = requestAnimationFrame(step);
    };
    r = requestAnimationFrame(step);
    return () => cancelAnimationFrame(r);
  }, [value]);
  return <>{d.toLocaleString('pt-BR')}</>;
}

export function useDelta(v: number) {
  const prev = useRef(v);
  const [d, setD] = useState<{ v: number; k: number } | null>(null);
  useEffect(() => {
    if (v === prev.current) return;
    setD({ v: v - prev.current, k: Date.now() }); prev.current = v;
    const t = setTimeout(() => setD(null), 1800);
    return () => clearTimeout(t);
  }, [v]);
  return d;
}

export function Shapes() {
  const s = [
    { c: '#e21b3c', cls: 'w-0 h-0 border-l-[50px] border-r-[50px] border-b-[86px] border-l-transparent border-r-transparent', st: { borderBottomColor: '#e21b3c', background: 'none' }, pos: 'top-[8%] left-[4%]' },
    { c: '#1368ce', cls: 'w-20 h-20 rotate-45 rounded-lg', pos: 'top-[60%] left-[2%]' },
    { c: '#d89e00', cls: 'w-24 h-24 rounded-full', pos: 'top-[12%] right-[5%]' },
    { c: '#26890c', cls: 'w-20 h-20 rounded-lg', pos: 'bottom-[8%] right-[4%]' },
  ];
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-30">
      {s.map((x, i) => <div key={i} className={`absolute float ${x.pos} ${x.cls}`}
        style={{ background: x.c, animationDelay: `${i * -2}s`, ...(x.st ?? {}) }} />)}
    </div>
  );
}

