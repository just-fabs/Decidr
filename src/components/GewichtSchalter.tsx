import { useRef, type KeyboardEvent } from 'react';
import { GEWICHT_STUFEN, eigenerWertText, gewichtName, gewichtText } from '@/utils/woerter';
import { useT } from '@/i18n';

/**
 * LB-34, LB-34a, LB-34b, LB-85: Gewicht als Schalter leicht / mittel / stark.
 * Gespeichert wird weiter die Zahl 1, 2 oder 3 (LB-93).
 * Am Handy steht der Schalter in eigener Zeile über die volle Breite, 44 px hoch (N-3).
 */
export default function GewichtSchalter({
  weight,
  argumentText,
  onChange,
}: {
  weight: number;
  argumentText: string;
  onChange: (weight: number) => void;
}) {
  const t = useT();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const aktuell = gewichtName(weight);
  const eigener = eigenerWertText(weight);
  const name = argumentText.trim() === '' ? t('gewicht.name.ohne') : t('gewicht.name', { text: argumentText.trim() });

  // Roving tabindex: das gewählte Feld ist per Tab erreichbar, sonst das erste
  const tabIndexVon = (wert: number) => (aktuell ? (wert === weight ? 0 : -1) : wert === 1 ? 0 : -1);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = GEWICHT_STUFEN.length;
    const ziel = (index + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    onChange(GEWICHT_STUFEN[ziel].wert);
    refs.current[ziel]?.focus();
  };

  return (
    <div className="flex w-full shrink-0 flex-col items-start gap-1 md:w-auto">
      <div
        role="radiogroup"
        aria-label={name}
        // Rahmen als Innenkontur (Outline), damit die Felder die vollen 44 px Höhe behalten und nicht 42
        className="flex h-11 w-full overflow-hidden rounded-md bg-aw-feld outline outline-1 -outline-offset-1 outline-lb-rahmen md:h-8 md:w-auto"
      >
        {GEWICHT_STUFEN.map((stufe, index) => {
          const gewaehlt = stufe.wert === weight;
          return (
            <button
              key={stufe.wert}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={gewaehlt}
              tabIndex={tabIndexVon(stufe.wert)}
              onClick={() => onChange(stufe.wert)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={`aw-fokus min-w-[3.25rem] flex-1 px-2 text-[15px] md:text-xs ${
                gewaehlt
                  ? 'border-2 border-[#d4d4d4] bg-aw-reiter font-bold text-aw-text'
                  : 'font-normal text-aw-grau hover:bg-aw-gedrueckt'
              }`}
            >
              {gewichtText(stufe.name)}
            </button>
          );
        })}
      </div>
      {eigener && <span className="text-xs text-aw-grau">{eigener}</span>}
    </div>
  );
}
