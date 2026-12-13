import { useEffect, useId, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useIstHandy } from '@/hooks/useIstHandy';
import { SCHRITTE, SCHRITT_ANZAHL } from './schritte';
import { useT } from '@/i18n';
import { kuerzelRueckgaengig } from '@/utils/tasten';
import { fokusAufHilfe, useFokusFalle } from './fokus';
import { KARTE_BREITE, imFenster, karteLage, karteOben, markierung, sichtVerschiebung, type Rechteck } from './lage';
import { useRundgang } from './useRundgang';

const gleich = (a: Rechteck | null, b: Rechteck | null) =>
  a === b || (!!a && !!b && ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k as keyof Rechteck] - b[k as keyof Rechteck]) < 0.5));

function scrollBereich(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const ov = getComputedStyle(p).overflowY;
    if (ov === 'auto' || ov === 'scroll') return p;
  }
  return null;
}

/** Rechteck des Elements, begrenzt auf den sichtbaren Teil seines Scroll-Bereichs (Blatt am Handy). */
function sichtbarerTeil(el: HTMLElement): Rechteck | null {
  const r = el.getBoundingClientRect();
  let oben = r.top;
  let unten = r.bottom;
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const ov = getComputedStyle(p).overflowY;
    if (ov === 'auto' || ov === 'scroll') {
      const pr = p.getBoundingClientRect();
      oben = Math.max(oben, pr.top);
      unten = Math.min(unten, pr.bottom);
      break;
    }
  }
  const h = unten - oben;
  return r.width > 0 && h > 0 ? { x: r.left, y: oben, w: r.width, h } : null;
}

const haupt =
  'aw-fokus h-9 rounded-md bg-[#e5e5e5] px-4 text-[13px] font-semibold text-[#121212] hover:bg-white';
const neben =
  'aw-fokus h-9 rounded-md border border-[#7a7a7a] px-4 text-[13px] font-semibold text-[#f5f5f5] hover:bg-[#333333]';
const textKnopf =
  'aw-fokus min-h-9 rounded-md px-1 text-[13px] text-[#d4d4d4] underline underline-offset-2 hover:text-[#f5f5f5]';

/** Rundgang: Abdunklung, Markierung und Karte (Spec Intro, Abschnitte C und D). */
export default function Rundgang() {
  const aktiv = useRundgang((s) => s.aktiv);
  return aktiv ? <RundgangAktiv /> : null;
}

function RundgangAktiv() {
  const t = useT();
  const schritt = useRundgang((s) => s.schritt);
  const modus = useRundgang((s) => s.modus);
  const weiter = useRundgang((s) => s.weiter);
  const zurueck = useRundgang((s) => s.zurueck);
  const beende = useRundgang((s) => s.beende);
  const eigene = useRundgang((s) => s.eigeneEntscheidung);
  const handy = useIstHandy();
  const { getViewport, setViewport } = useReactFlow();

  const titelId = useId();
  const textId = useId();
  const karte = useRef<HTMLDivElement>(null);
  const hauptKnopf = useRef<HTMLButtonElement>(null);
  const gepant = useRef(false);
  const gescrollt = useRef(false);
  const [ziel, setZiel] = useState<Rechteck | null>(null);
  const [flaeche, setFlaeche] = useState<Rechteck>({ x: 0, y: 0, w: 0, h: 0 });
  const [fenster, setFenster] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [masse, setMasse] = useState({ w: KARTE_BREITE, h: 200 });
  const [kopfUnten, setKopfUnten] = useState(52);

  const def = SCHRITTE[schritt];
  const letzter = schritt === SCHRITT_ANZAHL - 1;
  const erster = schritt === 0;
  const wiederholung = modus === 'wiederholung';

  // IN-49: Das Ziel wird laufend gemessen (Layout, Einpassen, Leiste und Fenstergröße verändern es).
  // Fehlt es im DOM, steht die Karte mittig ohne Markierung.
  useEffect(() => {
    gepant.current = false;
    gescrollt.current = false;
    const messe = () => {
      const el = def.ziel ? document.querySelector<HTMLElement>(def.ziel) : null;
      // R13-S1: Liegt das Ziel in einem Scroll-Bereich (Blatt am Handy), scrollt der Bereich einmal je Schritt
      // zum Anfang des Ziels; ist es höher als der Bereich, reicht der Anfang.
      if (el && !def.imBaum && !def.imKopf && !gescrollt.current) {
        const p = scrollBereich(el);
        if (p && p.clientHeight > 0) {
          gescrollt.current = true;
          const d = el.getBoundingClientRect().top - p.getBoundingClientRect().top;
          if (Math.abs(d) > 0.5) p.scrollTop += d;
        }
      }
      const neu = el ? sichtbarerTeil(el) : null;
      setZiel((alt) => (gleich(alt, neu) ? alt : neu));
      const f = document.getElementById('baum-flaeche')?.getBoundingClientRect();
      if (f) setFlaeche((alt) => (gleich(alt, { x: f.left, y: f.top, w: f.width, h: f.height }) ? alt : { x: f.left, y: f.top, w: f.width, h: f.height }));
      setFenster((alt) => (alt.w === window.innerWidth && alt.h === window.innerHeight ? alt : { w: window.innerWidth, h: window.innerHeight }));
      const kopf = document.querySelector('header')?.getBoundingClientRect();
      if (kopf) setKopfUnten((alt) => (Math.abs(alt - kopf.bottom) < 0.5 ? alt : kopf.bottom));
      const k = karte.current;
      if (k) setMasse((alt) => (alt.w === k.offsetWidth && alt.h === k.offsetHeight ? alt : { w: k.offsetWidth, h: k.offsetHeight }));

      // IN-16: Liegt das Ziel in der Baumfläche außerhalb der Sicht, wird die Ansicht verschoben (Zoom bleibt)
      if (def.imBaum && neu && f && !gepant.current) {
        const d = sichtVerschiebung(neu, { x: f.left, y: f.top, w: f.width, h: f.height });
        gepant.current = true;
        if (Math.abs(d.dx) > 0.5 || Math.abs(d.dy) > 0.5) {
          const { x, y, zoom } = getViewport();
          void setViewport({ x: x + d.dx, y: y + d.dy, zoom }, { duration: 200 });
        }
      }
    };
    messe();
    const lauf = window.setInterval(messe, 100);
    return () => window.clearInterval(lauf);
  }, [def, getViewport, setViewport]);

  // IN-21: Beim Start und bei jedem Schrittwechsel liegt der Fokus auf dem Hauptknopf
  useEffect(() => {
    hauptKnopf.current?.focus({ preventScroll: true });
  }, [schritt]);

  // IN-18: Esc beendet sofort, ohne Rückfrage
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      beende();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [beende]);

  // IN-23: Nach dem Ende liegt der Fokus auf dem Hilfe-Knopf (außer ein anderes Feld hat ihn schon, z. B. der Erststart)
  useEffect(() => () => fokusAufHilfe(true), []);

  // IN-21: Tab läuft im Kreis durch die Knöpfe der Karte
  const onTaste = useFokusFalle(karte);

  const m = ziel ? imFenster(markierung(ziel), fenster) : null;
  const oben = handy && karteOben(ziel, flaeche.w > 0 ? flaeche : { x: 0, y: 0, w: fenster.w, h: fenster.h });
  const lage = karteLage({
    ziel,
    karte: { w: handy ? fenster.w - 24 : KARTE_BREITE, h: masse.h },
    fenster,
    flaeche: flaeche.w > 0 ? flaeche : { x: 0, y: 0, w: fenster.w, h: fenster.h },
    imKopf: def.imKopf,
  });

  const kartenStil = handy
    ? ({ left: 12, right: 12, ...(oben ? { top: kopfUnten + 12 } : { bottom: 'calc(12px + env(safe-area-inset-bottom))' }) } as const)
    : ({ left: 0, top: 0, width: KARTE_BREITE, transform: `translate(${lage.x}px, ${lage.y}px)` } as const);

  // Schritt 10 mit drei Knöpfen: untereinander, Hauptknopf oben (Rechner und Handy)
  const stapel = letzter && !wiederholung;
  const knopfHoehe = handy ? '!h-11 !px-3' : '';
  // Handy: Der Text-Knopf darf in zwei Zeilen umbrechen, damit die Knopfzeile nicht umbricht (Karte bleibt niedrig)
  const textHandy = handy && !stapel ? 'flex-1 text-left leading-tight' : '';

  return (
    <div
      className="fixed inset-0 z-[100]"
      data-rundgang
      // IN-21: Ein Mausklick auf Abdunklung, Markierung oder Kopfleiste nimmt der Karte den Fokus nicht
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* IN-25: Schritt 1 dunkelt alles ab; sonst übernimmt der Schatten der Markierung die Abdunklung */}
      {!m && <div className="absolute inset-0 bg-black/60" />}
      {m && (
        <div
          aria-hidden="true"
          data-markierung
          className="rg-bewegt pointer-events-none absolute left-0 top-0 rounded-[10px]"
          style={{
            width: m.w,
            height: m.h,
            transform: `translate(${m.x}px, ${m.y}px)`,
            boxShadow: '0 0 0 2px #f5f5f5, 0 0 0 9999px rgba(0,0,0,0.6)',
          }}
        />
      )}
      <div
        ref={karte}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        aria-describedby={textId}
        onKeyDown={onTaste}
        className={`rg-bewegt absolute rounded-xl border border-[#7a7a7a] bg-[#1c1c1c] ${handy ? 'p-4' : 'p-5'} text-[#f5f5f5] shadow-2xl shadow-black/60`}
        style={kartenStil}
      >
        <div aria-live="polite">
          <p className="text-xs text-[#b4b4b4]">
            <span aria-hidden="true">{t('tour.fortschritt', { n: schritt + 1, gesamt: SCHRITT_ANZAHL })}</span>
            <span className="sr-only">
              {t('tour.fortschritt.vorgelesen', { n: schritt + 1, gesamt: SCHRITT_ANZAHL })}
            </span>
          </p>
          <h2 id={titelId} className="mt-1 text-base font-bold">
            {t(def.titel)}
          </h2>
          <p id={textId} className="mt-2 text-[15px] leading-normal md:text-sm md:leading-normal">
            {letzter && wiederholung ? t('tour.ende.text.wiederholung') : t(def.text, { shortcut: kuerzelRueckgaengig(t) })}
          </p>
        </div>

        <div
          className={`mt-5 flex gap-2 ${
            stapel ? 'flex-col-reverse items-stretch' : handy ? 'items-center justify-between' : 'flex-wrap items-center justify-between'
          }`}
        >
          {erster && (
            <>
              <button type="button" onClick={beende} className={`${textKnopf} ${knopfHoehe} ${textHandy}`}>
                {t('tour.ueberspringen')}
              </button>
              <button ref={hauptKnopf} type="button" onClick={weiter} className={`${haupt} ${knopfHoehe}`}>
                {t('tour.starten')}
              </button>
            </>
          )}
          {!erster && !letzter && (
            <>
              <button type="button" onClick={beende} className={`${textKnopf} ${knopfHoehe} ${textHandy}`}>
                {t('tour.beenden')}
              </button>
              <span className="flex gap-2">
                <button type="button" onClick={zurueck} className={`${neben} ${knopfHoehe}`}>
                  {t('tour.zurueck')}
                </button>
                <button ref={hauptKnopf} type="button" onClick={weiter} className={`${haupt} ${knopfHoehe}`}>
                  {t('tour.weiter')}
                </button>
              </span>
            </>
          )}
          {letzter && wiederholung && (
            <span className="ml-auto flex gap-2">
              <button type="button" onClick={zurueck} className={`${neben} ${knopfHoehe}`}>
                {t('tour.zurueck')}
              </button>
              <button ref={hauptKnopf} type="button" onClick={beende} className={`${haupt} ${knopfHoehe}`}>
                {t('tour.fertig')}
              </button>
            </span>
          )}
          {letzter && !wiederholung && (
            <>
              <button type="button" onClick={zurueck} className={`${neben} ${knopfHoehe}`}>
                {t('tour.zurueck')}
              </button>
              <button type="button" onClick={beende} className={`${neben} ${knopfHoehe}`}>
                {t('tour.behalten')}
              </button>
              <button ref={hauptKnopf} type="button" onClick={eigene} className={`${haupt} ${knopfHoehe}`}>
                {t('tour.eigene')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
