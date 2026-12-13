import { useDecisionStore } from '@/store/useDecisionStore';
import { Eye, EyeOff, Layers } from 'lucide-react';
import type { ViewMode } from '@/types';
import { useT, type Schluessel } from '@/i18n';

const modes: { value: ViewMode; label: Schluessel; icon: React.ReactNode }[] = [
  { value: 'simple', label: 'kopf.darstellung.kurz', icon: <EyeOff className="w-3.5 h-3.5" /> },
  { value: 'normal', label: 'kopf.darstellung.normal', icon: <Eye className="w-3.5 h-3.5" /> },
  { value: 'detailed', label: 'kopf.darstellung.alles', icon: <Layers className="w-3.5 h-3.5" /> },
];

export default function DetailSlider() {
  const t = useT();
  const viewMode = useDecisionStore((s) => s.viewMode);
  const setViewMode = useDecisionStore((s) => s.setViewMode);

  return (
    <div role="group" aria-label={t('kopf.darstellung')} data-intro="darstellung" className="flex items-center gap-0.5 bg-neutral-800 rounded-lg p-1 border border-neutral-700/50 md:gap-1">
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
          title={t(mode.label)}
          aria-label={t(mode.label)}
          aria-pressed={viewMode === mode.value}
        >
          {/* Am Handy (LB-54, SP-5a): ab 375 px stehen die Wörter, darunter nur die Symbole; beides passt dort nicht in eine Zeile. Gleiche Grenze in beiden Sprachen (SP-43). */}
          <span aria-hidden="true" className="flex min-[375px]:max-md:hidden">{mode.icon}</span>
          <span className="hidden min-[375px]:inline">{t(mode.label)}</span>
        </button>
      ))}
    </div>
  );
}
