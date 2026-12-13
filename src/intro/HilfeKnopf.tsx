import { CircleHelp } from 'lucide-react';
import { useT } from '@/i18n';
import { useRundgang } from './useRundgang';

/**
 * IN-37 bis IN-40: letzter Knopf der Kopfleiste, immer sichtbar, unabhängig vom Merker.
 * Der Text „Hilfe“ steht ab 1536 px und in der zweizeiligen Kopfleiste (768 bis 1279 px); bei 1280 bis 1535 px bliebe die Kopfleiste
 * sonst nicht einzeilig (SP-5a). Sonst nur das Symbol, Name und Tooltip bleiben. Die Stelle im DOM bestimmt die Kopfleiste (SP-34).
 */
export default function HilfeKnopf() {
  const t = useT();
  const oeffne = useRundgang((s) => s.oeffneHilfe);
  return (
    <button
      type="button"
      onClick={oeffne}
      data-intro="hilfe"
      title={t('hilfe.knopf.titel')}
      aria-label={t('hilfe.knopf')}
      aria-haspopup="dialog"
      className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#d4d4d4] transition-all duration-200 hover:bg-neutral-700/50 hover:text-neutral-200 md:h-auto md:w-auto md:py-1.5 min-[768px]:px-3 min-[1280px]:px-2.5 min-[1536px]:px-3"
    >
      <CircleHelp className="h-4 w-4" aria-hidden="true" />
      <span className="hidden min-[768px]:inline min-[1280px]:hidden min-[1536px]:inline">{t('hilfe.knopf')}</span>
    </button>
  );
}
