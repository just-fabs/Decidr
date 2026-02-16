import { useDecisionStore } from '@/store/useDecisionStore';
import { Eye, EyeOff, Layers } from 'lucide-react';
import type { ViewMode } from '@/types';

const modes: { value: ViewMode; label: string; icon: React.ReactNode }[] = [
  { value: 'simple', label: 'Simpel', icon: <EyeOff className="w-3.5 h-3.5" /> },
  { value: 'normal', label: 'Normal', icon: <Eye className="w-3.5 h-3.5" /> },
  { value: 'detailed', label: 'Detail', icon: <Layers className="w-3.5 h-3.5" /> },
];

export default function DetailSlider() {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const setViewMode = useDecisionStore((s) => s.setViewMode);

  return (
    <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1 border border-slate-700/50">
      {modes.map((mode) => (
        <button
          key={mode.value}
          onClick={() => setViewMode(mode.value)}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
            transition-all duration-200
            ${viewMode === mode.value
              ? 'bg-sky-500/20 text-sky-300 shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
            }
          `}
          title={mode.label}
        >
          {mode.icon}
          <span className="hidden sm:inline">{mode.label}</span>
        </button>
      ))}
    </div>
  );
}
