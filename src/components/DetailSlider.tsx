import { useDecisionStore } from '@/store/useDecisionStore';
import { Eye, EyeOff, Layers } from 'lucide-react';
import type { ViewMode } from '@/types';

const modes: { value: ViewMode; label: string; icon: React.ReactNode }[] = [
  { value: 'simple', label: 'Kurz', icon: <EyeOff className="w-3.5 h-3.5" /> },
  { value: 'normal', label: 'Normal', icon: <Eye className="w-3.5 h-3.5" /> },
  { value: 'detailed', label: 'Alles', icon: <Layers className="w-3.5 h-3.5" /> },
];

export default function DetailSlider() {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const setViewMode = useDecisionStore((s) => s.setViewMode);

  return (
    <div role="group" aria-label="Darstellung" className="flex items-center gap-1 bg-neutral-800 rounded-lg p-1 border border-neutral-700/50">
      {modes.map((mode) => (
        <button
          key={mode.value}
          onClick={() => setViewMode(mode.value)}
          className={`
            flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium
            transition-all duration-200
            ${viewMode === mode.value
              ? 'bg-neutral-400/20 text-neutral-200 shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-700/50'
            }
          `}
          title={mode.label}
          aria-label={mode.label}
          aria-pressed={viewMode === mode.value}
        >
          {mode.icon}
          <span className="hidden sm:inline">{mode.label}</span>
        </button>
      ))}
    </div>
  );
}
