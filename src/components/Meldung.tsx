import { useCallback, useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { Meldung as MeldungDaten } from '@/types';
import { fokussiere } from '@/utils/fokus';
import { useT } from '@/i18n';

/** LB-29: So lange steht die Meldung. */
export const MELDUNG_MS = 8000;

/** LB-87: Frage bzw. Option im Baum, auf die der Fokus nach dem Schließen der Meldung geht. */
function fokussiereZiel(ziel: MeldungDaten['ziel']) {
  if (!ziel) {
    // SP-42: über die Kennung des Knopfes, nicht über seinen Namen (der ist je Sprache anders)
    fokussiere(() => document.querySelector<HTMLElement>('header button[data-aktion="neu"]'));
    return;
  }
  const klasse = ziel.typ === 'frage' ? 'react-flow__node' : 'react-flow__edge';
  fokussiere(() => document.querySelector<HTMLElement>(`.${klasse}[data-id="${CSS.escape(ziel.id)}"]`));
}

/**
 * Meldung nach dem Löschen und nach „Neu“ (LB-26 bis LB-31, LB-46, LB-75, LB-87): schwebt unten über der Baumfläche
 * (nicht über der Auswertung), 480 px breit, 8 Sekunden. Die Zeit steht, solange die Maus darüber ist oder ein
 * Element darin den Fokus hat. Es gibt höchstens eine Meldung; eine neue ersetzt die alte.
 * Die Vorlese-Programme hören den Text über den Statusbereich (LB-86), nicht über diese Karte.
 */
export default function Meldung() {
  const meldung = useDecisionStore((s) => s.meldung);
  return meldung ? <MeldungKarte key={meldung.nr} meldung={meldung} /> : null;
}

function MeldungKarte({ meldung }: { meldung: MeldungDaten }) {
  const t = useT();
  const rueckgaengig = useDecisionStore((s) => s.rueckgaengig);
  const schliesseMeldung = useDecisionStore((s) => s.schliesseMeldung);
  const knopf = useRef<HTMLButtonElement>(null);
  const [maus, setMaus] = useState(false);
  const [fokus, setFokus] = useState(false);
  const pausiert = maus || fokus;
  const rest = useRef(MELDUNG_MS);

  // LB-29: Die Zeit läuft nur, solange weder Maus noch Fokus auf der Meldung liegen
  useEffect(() => {
    if (pausiert) return;
    const start = Date.now();
    const timer = setTimeout(schliesseMeldung, rest.current);
    return () => {
      clearTimeout(timer);
      rest.current = Math.max(0, rest.current - (Date.now() - start));
    };
  }, [pausiert, schliesseMeldung]);

  // LB-87: Nach dem Löschen liegt der Fokus auf „Rückgängig“ in der Meldung (die Zeit steht dann)
  useEffect(() => {
    if (meldung.art === 'geloescht') knopf.current?.focus({ preventScroll: true });
  }, [meldung.art]);

  const zuruecknehmen = useCallback(() => {
    rueckgaengig();
    fokussiereZiel(meldung.ziel);
  }, [rueckgaengig, meldung.ziel]);

  return (
    <div
      role="group"
      aria-label={t('meldung.name')}
      onMouseEnter={() => setMaus(true)}
      onMouseLeave={() => setMaus(false)}
      onFocus={() => setFokus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFokus(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        schliesseMeldung();
        fokussiereZiel(meldung.ziel);
      }}
      data-meldung={meldung.art}
      className="
        pointer-events-auto flex w-full max-w-[480px] items-center justify-between gap-3
        rounded-lg border border-lb-rahmen bg-aw-gedrueckt py-2 pl-4 pr-2
        shadow-2xl shadow-black/60
      "
    >
      <p className="min-w-0 break-words text-sm text-aw-text">{t(meldung.msg)}</p>
      <button
        ref={knopf}
        type="button"
        onClick={zuruecknehmen}
        className="
          aw-fokus flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#8a8a8a] px-3
          text-sm font-semibold text-aw-text hover:bg-aw-reiter max-md:h-11
        "
      >
        <Undo2 className="h-4 w-4" aria-hidden="true" />
        {t('meldung.rueckgaengig')}
      </button>
    </div>
  );
}

/**
 * LB-86: dauerhaft vorhandener Bereich `role="status"`. Liest vor: den Text der Meldung beim Löschen und bei „Neu“,
 * nach Rückgängig „Undo: {step}“ bzw. „Rückgängig: {Schritt}“, nach Wiederholen entsprechend, „Option added“, nach dem Sprachwechsel
 * „Language: English“ (SP-37). Die Ansage ist ein Schlüssel mit Werten (SP-41) und steht in der aktiven Sprache.
 */
export function Statusbereich() {
  const t = useT();
  const ansage = useDecisionStore((s) => s.ansage);
  // Gleiche Texte hintereinander: ein angehängtes festes Leerzeichen lässt das Vorlese-Programm den Bereich neu lesen
  return (
    <div role="status" aria-live="polite" className="sr-only">
      {ansage.msg ? t(ansage.msg) : ''}
      {ansage.nr % 2 === 1 ? '\u00A0' : ''}
    </div>
  );
}
