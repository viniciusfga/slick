import { useState } from 'react';
import { Archive, Cloud, CloudOff, Database, History, Plus, RefreshCw, Settings2 } from 'lucide-react';
import type { ClassRoom, SyncStatus } from '../../store';

interface ClassBarProps {
  classes: ClassRoom[];
  activeClass: ClassRoom;
  syncStatus: SyncStatus;
  onForceSync: () => void;
  onSelect: (id: string) => void;
  onCreateNew: () => void;
  onEditActive: () => void;
  onOpenHistory: () => void;
  onOpenBackup: () => void;
}

export function ClassBar({
  classes,
  activeClass,
  syncStatus,
  onForceSync,
  onSelect,
  onCreateNew,
  onEditActive,
  onOpenHistory,
  onOpenBackup,
}: ClassBarProps) {
  const [showArchived, setShowArchived] = useState(false);

  const activeList = classes.filter((c) => !c.archived);
  const archivedList = classes.filter((c) => c.archived);
  const displayed = showArchived ? classes : activeList.length > 0 ? activeList : classes;

  return (
    <section className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-3 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest text-white/75">
            Suas Turmas ({activeList.length})
          </span>

          {syncStatus === 'synced' ? (
            <span
              className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 inline-flex items-center gap-1.5"
              title="Salvo no servidor e sincronizado em tempo real entre dispositivos"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Sincronizado</span>
            </span>
          ) : syncStatus === 'syncing' || syncStatus === 'connecting' ? (
            <span
              className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 inline-flex items-center gap-1.5"
              title="Sincronizando alterações com o servidor"
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{syncStatus === 'connecting' ? 'Conectando...' : 'Salvando...'}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onForceSync}
              className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 hover:bg-amber-400/30 inline-flex items-center gap-1.5 transition"
              title="Servidor indisponível — alterações salvas localmente serão sincronizadas ao reconectar. Clique para tentar agora."
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>Modo Local (Offline)</span>
            </button>
          )}

          {archivedList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className={`text-xs font-extrabold px-2.5 py-1 rounded-full inline-flex items-center gap-1 transition ${
                showArchived
                  ? 'bg-amber-400 text-[#2b0a5e]'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>
                {showArchived ? 'Ocultar arquivadas' : `Arquivadas (${archivedList.length})`}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditActive}
            className="btn3d bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 text-xs flex items-center gap-1.5"
            title="Configurar cor, ícone, duplicar ou arquivar turma atual"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Configurar Turma</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="btn3d bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 text-xs flex items-center gap-1.5"
            title="Ver relatórios de questionários salvos no histórico da turma"
          >
            <History className="w-3.5 h-3.5" />
            <span>Histórico</span>
          </button>

          <button
            type="button"
            onClick={onOpenBackup}
            className="btn3d bg-white/15 hover:bg-white/25 text-white px-3 py-1.5 text-xs flex items-center gap-1.5"
            title="Exportar/Importar JSON e exportar CSV"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Backups & CSV</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {displayed.map((cls) => {
          const isActive = cls.id === activeClass.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => onSelect(cls.id)}
              className={`shrink-0 rounded-2xl px-3.5 py-2 font-extrabold text-sm flex items-center gap-2 transition border-2 ${
                isActive
                  ? 'bg-white text-[#2b0a5e] border-yellow-300 shadow-[0_4px_0_rgba(0,0,0,0.25)]'
                  : 'bg-white/10 text-white border-transparent hover:bg-white/20'
              } ${cls.archived ? 'opacity-70' : ''}`}
            >
              <span
                className="w-7 h-7 rounded-xl grid place-items-center text-base shrink-0 shadow-sm"
                style={{ backgroundColor: cls.color }}
              >
                {cls.icon}
              </span>
              <span className="max-w-[180px] truncate">{cls.name}</span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-black ${
                  isActive ? 'bg-[#46178f]/10 text-[#46178f]' : 'bg-black/20 text-white/80'
                }`}
              >
                {cls.students.length}
              </span>
              {cls.archived && (
                <Archive className="w-3.5 h-3.5 opacity-70" aria-label="Turma arquivada" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onCreateNew}
          className="shrink-0 rounded-2xl px-3.5 py-2 font-extrabold text-sm flex items-center gap-1.5 border-2 border-dashed border-white/40 text-white/90 hover:bg-white/15 hover:border-white transition"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Turma</span>
        </button>
      </div>
    </section>
  );
}
