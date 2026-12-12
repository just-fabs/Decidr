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
    <div role="group" aria-label="Darstellung" data-intro="darstellung" className="flex items-center gap-0.5 bg-neutral-800 rounded-lg p-1 border border-neutral-700/50 md:gap-1">
      {modes.map((mode) => (
        <button
          key={mode.value}
          onClick={() => setViewMode(mode.value)}
          className={`
            aw-fokus flex min-h-11 min-w-11 items-center justify-center gap-1 px-2 rounded-md text-xs font-medium md:min-h-0 md:min-w-0 md:gap-1.5 md:px-3 md:py-1.5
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
          {/* Am Handy (LB-54): ab 360 px stehen die Wörter, darunter nur die Symbole; beides passt dort nicht in eine Zeile */}
          <span aria-hidden="true" className="flex min-[360px]:max-md:hidden">{mode.icon}</span>
          <span className="hidden min-[360px]:inline">{mode.label}</span>
        </button>
      ))}
    </div>
  );
}
