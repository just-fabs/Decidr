import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { useIstHandy } from '@/hooks/useIstHandy';
import { TEXTE, type TextSchluessel } from './texte';
import { useRundgang } from './useRundgang';

/** Reihenfolge der Abschnitte (IN-42); „Rückgängig“ kommt mit Schritt 3 (IN-47). */
const ABSCHNITTE: { titel: TextSchluessel; text: TextSchluessel; handy?: TextSchluessel }[] = [
  { titel: 'hilfe.frage.titel', text: 'hilfe.frage.text' },
  { titel: 'hilfe.option.titel', text: 'hilfe.option.text' },
  { titel: 'hilfe.argumente.titel', text: 'hilfe.argumente.text' },
  { titel: 'hilfe.wertung.titel', text: 'hilfe.wertung.text' },
  { titel: 'hilfe.folgefrage.titel', text: 'hilfe.folgefrage.text' },
  { titel: 'hilfe.auswertung.titel', text: 'hilfe.auswertung.text', handy: 'hilfe.auswertung.handy' },
  { titel: 'hilfe.darstellung.titel', text: 'hilfe.darstellung.text' },
  { titel: 'hilfe.speichern.titel', text: 'hilfe.speichern.text' },
  { titel: 'hilfe.neu.titel', text: 'hilfe.neu.text' },
  { titel: 'hilfe.tastatur.titel', text: 'hilfe.tastatur.text' },
];

/** Hilfe-Fenster (Spec Intro IN-41 bis IN-47): modaler Dialog mit „Rundgang starten“ oben. */
export default function Hilfe() {
  const offen = useRundgang((s) => s.hilfeOffen);
  return offen ? <HilfeOffen /> : null;
}

function HilfeOffen() {
  const schliesse = useRundgang((s) => s.schliesseHilfe);
  const starte = useRundgang((s) => s.starteWiederholung);
  const handy = useIstHandy();
  const titelId = useId();
  const fenster = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);

  // IN-45: Beim Öffnen liegt der Fokus auf „Rundgang starten“
  useEffect(() => {
    start.current?.focus({ preventScroll: true });
  }, []);

  const zumKnopf = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-intro="hilfe"]')?.focus());
  const zu = () => {
    schliesse();
    zumKnopf();
  };

  // IN-45: Esc schließt, der Fokus geht zurück auf den Hilfe-Knopf
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      useRundgang.getState().schliesseHilfe();
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-intro="hilfe"]')?.focus());
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  const onTaste = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const knoepfe = [...(fenster.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    if (knoepfe.length === 0) return;
    const erste = knoepfe[0];
    const letzte = knoepfe[knoepfe.length - 1];
    if (e.shiftKey && document.activeElement === erste) {
      e.preventDefault();
      letzte.focus();
    } else if (!e.shiftKey && document.activeElement === letzte) {
      e.preventDefault();
      erste.focus();
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[90] bg-black/60 ${handy ? '' : 'flex items-center justify-center p-4'}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) zu();
      }}
      data-hilfe-hintergrund
    >
      <div
        ref={fenster}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        onKeyDown={onTaste}
        className={`flex flex-col overflow-hidden bg-[#1c1c1c] text-[#f5f5f5] ${
          handy
            ? 'h-full w-full'
            : 'max-h-[80%] w-[560px] max-w-full rounded-xl border border-[#7a7a7a] shadow-2xl shadow-black/60'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-aw-linie py-1 pl-5 pr-2">
          <h2 id={titelId} className="text-lg font-bold">
            {TEXTE['hilfe.titel']}
          </h2>
          <button
            type="button"
            onClick={zu}
            aria-label={TEXTE['hilfe.schliessen']}
            title={TEXTE['hilfe.schliessen']}
            className="aw-fokus flex h-11 w-11 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="text-sm">{TEXTE['hilfe.einleitung']}</p>
          <button
            ref={start}
            type="button"
            onClick={starte}
            className="aw-fokus mt-3 h-11 rounded-md bg-[#e5e5e5] px-5 text-[13px] font-semibold text-[#121212] hover:bg-white md:h-9"
          >
            {TEXTE['hilfe.rundgang']}
          </button>
          <p className="mt-2 text-xs text-[#b4b4b4]">{TEXTE['hilfe.rundgang.hinweis']}</p>
          {ABSCHNITTE.map((a) => (
            <section key={a.titel} className="mt-4">
              <h3 className="text-sm font-bold">{TEXTE[a.titel]}</h3>
              <p className="text-sm">
                {TEXTE[a.text]}
                {handy && a.handy ? ` ${TEXTE[a.handy]}` : ''}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
