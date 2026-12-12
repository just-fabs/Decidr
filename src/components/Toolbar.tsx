import { useCallback } from 'react';
import { Save, FolderOpen, FilePlus, GitBranch, Scale } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { saveToFile, loadFromFile } from '@/utils/fileIO';
import DetailSlider from './DetailSlider';
import { KNOPF_ID, TITEL_ID } from './Auswertung';

export default function Toolbar() {
  const title = useDecisionStore((s) => s.title);
  const setTitle = useDecisionStore((s) => s.setTitle);
  const newTree = useDecisionStore((s) => s.newTree);
  const loadTree = useDecisionStore((s) => s.loadTree);
  const toFileSchema = useDecisionStore((s) => s.toFileSchema);
  const auswertungOffen = useDecisionStore((s) => s.auswertungOffen);
  const oeffneAuswertung = useDecisionStore((s) => s.oeffneAuswertung);
  const schliesseAuswertung = useDecisionStore((s) => s.schliesseAuswertung);

  const handleSave = useCallback(async () => {
    const data = toFileSchema();
    await saveToFile(data);
  }, [toFileSchema]);

  const handleLoad = useCallback(async () => {
    const data = await loadFromFile();
    if (data) {
      loadTree(data);
    }
  }, [loadTree]);

  const handleNew = useCallback(() => {
    if (window.confirm('Aktuellen Baum verwerfen und neu beginnen?')) {
      newTree();
    }
  }, [newTree]);

  // AW-2, AW-51: Knopf schaltet; nach dem Öffnen liegt der Fokus auf der Überschrift
  const handleAuswertung = useCallback(() => {
    if (auswertungOffen) {
      schliesseAuswertung();
    } else {
      oeffneAuswertung();
      requestAnimationFrame(() => document.getElementById(TITEL_ID)?.focus());
    }
  }, [auswertungOffen, oeffneAuswertung, schliesseAuswertung]);

  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 bg-neutral-900/80 backdrop-blur-sm border-b border-neutral-700/50 z-50">
      {/* Logo & Title */}
      <div className="flex items-center gap-2.5 mr-2">
        <div className="flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-neutral-300" />
          <span className="text-sm font-bold text-neutral-300 tracking-wide hidden sm:inline">
            Decidr
          </span>
        </div>
        <div className="h-5 w-px bg-neutral-700 hidden sm:block" />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="
            bg-transparent border-none outline-none
            text-sm font-medium text-neutral-200
            placeholder-neutral-500
            w-40 sm:w-64 lg:w-80
            focus:ring-1 focus:ring-neutral-400/50 rounded px-1.5 py-0.5
            transition-all
          "
          placeholder="Titel der Entscheidung"
          aria-label="Titel der Entscheidung"
        />
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Detail Slider */}
      <DetailSlider />

      {/* Separator */}
      <div className="hidden h-5 w-px bg-neutral-700 sm:block" />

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

      {/* File actions */}
      <div className="flex items-center gap-1">
        <ToolbarButton onClick={handleNew} icon={<FilePlus className="w-4 h-4" />} label="Neu" />
        <ToolbarButton onClick={handleLoad} icon={<FolderOpen className="w-4 h-4" />} label="Laden" />
        <ToolbarButton onClick={handleSave} icon={<Save className="w-4 h-4" />} label="Speichern" primary />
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
        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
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
