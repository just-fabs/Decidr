import { CircleHelp } from 'lucide-react';
import { TEXTE } from './texte';
import { useRundgang } from './useRundgang';

/** IN-37 bis IN-40: letzter Knopf der Kopfleiste, immer sichtbar, unabhängig vom Merker. */
export default function HilfeKnopf() {
  const oeffne = useRundgang((s) => s.oeffneHilfe);
  return (
    <button
      type="button"
      onClick={oeffne}
      data-intro="hilfe"
      title={TEXTE['hilfe.knopf.titel']}
      aria-label={TEXTE['hilfe.knopf']}
      aria-haspopup="dialog"
      className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-[#d4d4d4] transition-all duration-200 hover:bg-neutral-700/50 hover:text-neutral-200 md:order-last md:h-auto md:w-auto md:px-3 md:py-1.5"
    >
      <CircleHelp className="h-4 w-4" aria-hidden="true" />
      <span className="hidden md:inline">{TEXTE['hilfe.knopf']}</span>
    </button>
  );
}
