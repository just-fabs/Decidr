import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import { blasenPlatz, type Rechteck } from '@/utils/ansicht';

const rechteckVon = (el: Element): Rechteck => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

/**
 * LB-60: Das „?“ an einer Option (Begründung) oder, in „Kurz“, an einer Frage (Bemerkung) ist ein Knopf.
 * Tippen oder Klicken zeigt den Text in einer Blase; erneutes Tippen, Tippen daneben oder Esc schließt sie.
 * Am Rechner zeigen auch Überfahren mit der Maus und Tastatur-Fokus die Blase.
 * Die Blase steht dort, wo sie keine andere Frage und keine andere Beschriftung verdeckt (`blasenPlatz`).
 */
export default function HinweisKnopf({ name, text }: { name: string; text: string }) {
  const blasenId = useId();
  const knopf = useRef<HTMLButtonElement>(null);
  const blase = useRef<HTMLDivElement>(null);
  const [offen, setOffen] = useState(false);
  const [maus, setMaus] = useState(false);
  const [fokus, setFokus] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number; zeiger: [number, number, number, number] | null } | null>(null);
  const sichtbar = offen || maus || fokus;
  // Eine alte Stelle wird beim Schließen nicht gelöscht: Beim nächsten Öffnen misst das Layout-Effekt vor dem Zeichnen neu

  const schliessen = useCallback(() => {
    setOffen(false);
    setMaus(false);
    setFokus(false);
  }, []);

  // Blase messen und an eine freie Stelle setzen (nach jedem Zeichnen, solange sie steht)
  useLayoutEffect(() => {
    if (!sichtbar) return;
    const k = knopf.current;
    const b = blase.current;
    if (!k || !b) return;
    const besitzer = k.closest('.react-flow__node, [data-optionlabel]') ?? k;
    const flaeche = document.querySelector('.react-flow') ?? document.body;
    const hindernisse = [...document.querySelectorAll('.react-flow__node, [data-optionlabel]')]
      .filter((el) => el !== besitzer && !besitzer.contains(el))
      .map(rechteckVon);
    const kr = k.getBoundingClientRect();
    const p = blasenPlatz({
      besitzer: rechteckVon(besitzer),
      ankerX: kr.left + kr.width / 2,
      blase: { w: b.offsetWidth, h: b.offsetHeight },
      flaeche: rechteckVon(flaeche),
      hindernisse,
    });
    // Steht die Blase nicht unmittelbar am „?“, führt eine dünne Linie vom Knopf zur Blase
    const ax = kr.left + kr.width / 2;
    const ay = kr.top + kr.height / 2;
    const bx = Math.max(p.x, Math.min(ax, p.x + b.offsetWidth));
    const by = Math.max(p.y, Math.min(ay, p.y + b.offsetHeight));
    const zeiger: [number, number, number, number] | null =
      Math.hypot(ax - bx, ay - by) > 20 ? [ax, ay, bx, by] : null;
    setPos((alt) =>
      alt && alt.x === p.x && alt.y === p.y && alt.zeiger?.join() === zeiger?.join() ? alt : { x: p.x, y: p.y, zeiger },
    );
  }, [sichtbar, text]);

  // Esc, Tippen daneben, Zoomen, Fenstergröße: Blase zu
  useEffect(() => {
    if (!sichtbar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') schliessen();
    };
    const onDown = (e: Event) => {
      const t = e.target as Node | null;
      if (t && (knopf.current?.contains(t) || blase.current?.contains(t))) return;
      schliessen();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('wheel', schliessen, { passive: true });
    window.addEventListener('resize', schliessen);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('wheel', schliessen);
      window.removeEventListener('resize', schliessen);
    };
  }, [sichtbar, schliessen]);

  return (
    <>
      <button
        ref={knopf}
        type="button"
        aria-label={name}
        aria-expanded={sichtbar}
        aria-describedby={sichtbar ? blasenId : undefined}
        // Am Handy ist die Tippfläche 44 × 44 px, nimmt aber im Text nur 16 px Platz (negativer Rand)
        className="nodrag nopan aw-fokus inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-neutral-300 max-md:-m-3.5 max-md:h-11 max-md:w-11"
        onClick={(e) => {
          e.stopPropagation();
          setOffen((o) => !o);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setMaus(true)}
        onPointerLeave={() => setMaus(false)}
        onFocus={(e) => {
          let sichtbarerFokus = true;
          try {
            sichtbarerFokus = e.currentTarget.matches(':focus-visible');
          } catch {
            /* ältere Browser: Fokus zeigt die Blase */
          }
          if (sichtbarerFokus) setFokus(true);
        }}
        onBlur={() => setFokus(false)}
      >
        <HelpCircle className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
      </button>
      {sichtbar &&
        createPortal(
          <>
            {pos?.zeiger && (
              <svg
                aria-hidden="true"
                style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 99998, pointerEvents: 'none' }}
              >
                <line
                  x1={pos.zeiger[0]}
                  y1={pos.zeiger[1]}
                  x2={pos.zeiger[2]}
                  y2={pos.zeiger[3]}
                  stroke="#b4b4b4"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              </svg>
            )}
          <div
            ref={blase}
            id={blasenId}
            role="tooltip"
            style={{
              position: 'fixed',
              left: pos?.x ?? 0,
              top: pos?.y ?? 0,
              visibility: pos ? 'visible' : 'hidden',
              zIndex: 99999,
              pointerEvents: 'none',
            }}
            className="max-w-[250px] whitespace-pre-wrap break-words rounded-lg border border-aw-rahmen bg-aw-gedrueckt px-3 py-2 text-[13px] text-aw-text shadow-xl"
          >
            {text}
          </div>
          </>,
          document.body,
        )}
    </>
  );
}
