import { useCallback } from 'react';
import { Save, FolderOpen, FilePlus, GitBranch, Scale } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { saveToFile, loadFromFile } from '@/utils/fileIO';
import DetailSlider from './DetailSlider';
import VerlaufKnoepfe from './VerlaufKnoepfe';
import { KNOPF_ID, TITEL_ID } from './Auswertung';
import HilfeKnopf from '@/intro/HilfeKnopf';

export default function Toolbar() {
  const title = useDecisionStore((s) => s.title);
  const setTitle = useDecisionStore((s) => s.setTitle);
  const schliesseTextschritt = useDecisionStore((s) => s.schliesseTextschritt);
  const neuBeginnen = useDecisionStore((s) => s.neuBeginnen);
  const ladeDatei = useDecisionStore((s) => s.ladeDatei);
  const toFileSchema = useDecisionStore((s) => s.toFileSchema);
  const auswertungOffen = useDecisionStore((s) => s.auswertungOffen);
  const oeffneAuswertung = useDecisionStore((s) => s.oeffneAuswertung);
  const schliesseAuswertung = useDecisionStore((s) => s.schliesseAuswertung);

  const handleSave = useCallback(async () => {
    const data = toFileSchema();
    await saveToFile(data);
  }, [toFileSchema]);

  // LB-47: „Laden“ ist ein Schritt und lässt sich zurücknehmen; keine Rückfrage, keine Meldung
  const handleLoad = useCallback(async () => {
    const data = await loadFromFile();
    if (data) {
      ladeDatei(data);
    }
  }, [ladeDatei]);

  // LB-46 (F2 = A): „Neu“ fragt nicht mehr, sondern beginnt sofort neu; unten steht „Neuer Baum begonnen.“ mit „Rückgängig“
  const handleNew = neuBeginnen;

  // AW-2, AW-51: Knopf schaltet; nach dem Öffnen liegt der Fokus auf der Überschrift
  const handleAuswertung = useCallback(() => {
    if (auswertungOffen) {
      schliesseAuswertung();
    } else {
      oeffneAuswertung();
      requestAnimationFrame(() => document.getElementById(TITEL_ID)?.focus());
    }
  }, [auswertungOffen, oeffneAuswertung, schliesseAuswertung]);

  // LB-54: Am Handy zwei Zeilen zu je 52 px (Rand 12 px, unter 360 px 8 px); am Rechner eine Zeile.
  // Die beiden Zeilen lösen sich ab 768 px auf (`md:contents`), die Kinder liegen dann in einer Reihe.
  return (
    <header className="flex flex-col bg-neutral-900/80 backdrop-blur-sm border-b border-neutral-700/50 z-50 md:flex-row md:flex-wrap md:items-center md:gap-x-3 md:gap-y-2 md:px-4 md:py-2.5">
      {/* Zeile 1: Logo, Titel */}
      <div className="flex h-[52px] items-center gap-2 px-2 min-[360px]:px-3 md:contents">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 md:mr-2 md:flex-none">
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 shrink-0 text-neutral-300" aria-hidden="true" />
            <span className="text-sm font-bold text-neutral-300 tracking-wide hidden md:inline">
              Decidr
            </span>
          </div>
          <div className="h-5 w-px bg-neutral-700 hidden md:block" />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={schliesseTextschritt}
            className="
              bg-transparent border-none outline-none
              text-sm font-medium text-neutral-200
              placeholder-neutral-500
              min-w-0 flex-1 h-11 md:h-auto md:flex-none md:w-64 min-[1536px]:w-80
              focus:ring-1 focus:ring-neutral-400/50 rounded px-1.5 py-0.5
              transition-all
            "
            placeholder="Titel der Entscheidung"
            aria-label="Titel der Entscheidung"
          />
        </div>

        {/* LB-43, LB-54: Rückgängig und Wiederholen nach dem Titelfeld */}
        <VerlaufKnoepfe />

        {/* Intro IN-37, IN-39: Hilfe ist am Rechner der letzte Eintrag der Kopfleiste (order-last), am Handy rechts in Zeile 1 */}
        <div className="hidden h-5 w-px bg-neutral-700 md:order-last md:block" />
        <HilfeKnopf />
      </div>

      {/* Zeile 2 am Handy: Darstellung links, Neu, Laden, Speichern rechts */}
      <div className="flex h-[52px] items-center justify-between gap-1 px-2 min-[360px]:px-3 md:contents">
        {/* Spacer */}
        <div className="hidden flex-1 md:block" />

        {/* Darstellung */}
        <DetailSlider />

        {/* Separator */}
        <div className="hidden h-5 w-px bg-neutral-700 md:block" />

        {/* AW-1: Auswertung (erst ab 768 px; am Handy gibt es dafür die Reiter) */}
        <button
          type="button"
          id={KNOPF_ID}
          onClick={handleAuswertung}
          aria-expanded={auswertungOffen}
          aria-controls="auswertung"
          className={`aw-fokus hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium md:flex ${
            auswertungOffen ? 'bg-aw-gedrueckt text-aw-text' : 'text-aw-grau hover:bg-neutral-700/50 hover:text-neutral-200'
          }`}
        >
          <Scale className="h-4 w-4" aria-hidden="true" />
          Auswertung
        </button>
        <div className="hidden h-5 w-px bg-neutral-700 md:block" />

        {/* Dateien */}
        <div data-intro="speichern" className="flex items-center md:gap-1">
          <ToolbarButton onClick={handleNew} icon={<FilePlus className="w-4 h-4" />} label="Neu" />
          <ToolbarButton onClick={handleLoad} icon={<FolderOpen className="w-4 h-4" />} label="Laden" />
          <ToolbarButton onClick={handleSave} icon={<Save className="w-4 h-4" />} label="Speichern" primary />
        </div>
      </div>
    </header>
  );
}

function ToolbarButton({
  onClick,
  icon,
  label,
  primary,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        aw-fokus flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium
        h-11 w-11 md:h-auto md:w-auto md:px-3 md:py-1.5
        transition-all duration-200
        ${primary
          ? 'bg-neutral-400/20 text-neutral-200 hover:bg-neutral-400/30 border border-neutral-400/30'
          : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-700/50'
        }
      `}
      title={label}
      aria-label={label}
    >
      <span aria-hidden="true">{icon}</span>
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
