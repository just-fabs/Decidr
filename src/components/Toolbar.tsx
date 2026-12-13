import { useCallback, type ReactNode } from 'react';
import { Save, FolderOpen, FilePlus, GitBranch, Scale } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { saveToFile, loadFromFile } from '@/utils/fileIO';
import { useT } from '@/i18n';
import { useIstHandy } from '@/hooks/useIstHandy';
import { useEinzeilig } from '@/hooks/useEinzeilig';
import DetailSlider from './DetailSlider';
import VerlaufKnoepfe from './VerlaufKnoepfe';
import SpracheKnopf from './SpracheKnopf';
import { KNOPF_ID, TITEL_ID } from './Auswertung';
import HilfeKnopf from '@/intro/HilfeKnopf';
import { useRundgang } from '@/intro/useRundgang';

/** Kein eigenes Kästchen, nur `inert` für alles, was unter Rundgang oder Hilfe gesperrt ist (IN-15, IN-41); der Sprachumschalter steht daneben (SP-33). */
function Sperre({ gesperrt, children }: { gesperrt: boolean; children: ReactNode }) {
  return (
    <div inert={gesperrt} className="contents">
      {children}
    </div>
  );
}

/**
 * Kopfleiste (SP-2 bis SP-5b, Breiten-Tabelle der Spec „Sprache“):
 * - ab 1280 px eine Zeile: Logo, Titel, Rückgängig, Wiederholen │ Darstellung │ Auswertung │ Neu, Laden, Speichern │ Sprache, Hilfe;
 * - 768 bis 1279 px zwei feste Zeilen zu je 48 px: Zeile 1 Logo, Titel, Rückgängig, Wiederholen │ Sprache, Hilfe;
 *   Zeile 2 Darstellung, Auswertung │ Neu, Laden, Speichern (kein Umbruch, kein `flex-wrap`);
 * - unter 768 px zwei Zeilen zu je 52 px (LB-54): Zeile 1 Logo (ab 400 px), Titel, Rückgängig, Wiederholen, Sprache, Hilfe;
 *   Zeile 2 Darstellung, Neu, Laden, Speichern.
 * Die zwei Zeilen lösen sich ab 1280 px auf (`contents`), die Kinder liegen dann in einer Reihe. Die Reihenfolge im DOM ist die
 * sichtbare und damit die Tab-Reihenfolge (SP-34): ab 1280 px stehen Sprache und Hilfe hinter „Speichern“, darunter in Zeile 1.
 * Keine eigene Stapelebene (`z-index`, `backdrop-filter`): Sonst läge der Sprachumschalter nicht über der Abdunklung (SP-33).
 *
 * Falle bei den Klassen: Tailwind setzt `md:` (48rem) hinter alle `min-[…px]:`-Klassen. Ein `md:px-3` schlägt darum ein `min-[1280px]:px-2.5`.
 * Wo beide dieselbe Eigenschaft setzen, steht `min-[768px]:` statt `md:`; sonst gelten beide in derselben Reihenfolge der Größen.
 */
export default function Toolbar() {
  const t = useT();
  const einzeilig = useEinzeilig();
  const handy = useIstHandy();
  const gesperrt = useRundgang((s) => s.aktiv || s.hilfeOffen);
  // SP-33: Am Handy deckt das Hilfe-Fenster die ganze Fläche; dort liegt auch die Kopfleiste darunter
  const hilfeVollbild = useRundgang((s) => s.hilfeOffen) && handy;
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

  // LB-46 (F2 = A): „Neu“ fragt nicht mehr, sondern beginnt sofort neu; unten steht die Meldung mit „Rückgängig“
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

  const trenner = (klassen: string) => <div className={`h-5 w-px shrink-0 bg-neutral-700 ${klassen}`} aria-hidden="true" />;

  // Sprache und Hilfe: je nach Breite an einer anderen Stelle im DOM (SP-34)
  const sprachGruppe = (
    <>
      {trenner('hidden md:block')}
      <Sperre gesperrt={hilfeVollbild}>
        <SpracheKnopf hoch={!hilfeVollbild} />
      </Sperre>
      <Sperre gesperrt={gesperrt}>
        <HilfeKnopf />
      </Sperre>
    </>
  );

  return (
    <header className="flex flex-col border-b border-neutral-700/50 bg-neutral-900/80 min-[1280px]:flex-row min-[1280px]:items-center min-[1280px]:gap-3 min-[1280px]:px-4 min-[1280px]:py-2.5">
      {/* Zeile 1 */}
      <div className="flex h-[52px] items-center gap-1 px-2 min-[360px]:px-3 md:h-12 md:gap-3 md:px-4 min-[1280px]:contents">
        <Sperre gesperrt={gesperrt}>
          {/* Logo, Wortmarke (ab 1680 px, SP-2), Titelfeld */}
          <div className="mr-1 flex min-w-0 flex-1 items-center gap-2 min-[768px]:mr-0 md:gap-2.5 min-[1280px]:mr-2 min-[1280px]:flex-none">
            <GitBranch className="hidden h-5 w-5 shrink-0 text-neutral-300 min-[400px]:block" aria-hidden="true" />
            <span className="hidden text-sm font-bold tracking-wide text-neutral-300 min-[1680px]:inline">{t('kopf.marke')}</span>
            {trenner('hidden min-[1680px]:block')}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={schliesseTextschritt}
              className="
                h-11 min-w-0 flex-1 rounded border-none bg-transparent px-1.5 py-0.5
                text-sm font-medium text-neutral-200 placeholder-neutral-500 outline-none
                transition-all focus:ring-1 focus:ring-neutral-400/50
                md:h-auto md:max-w-[320px]
                min-[1280px]:w-56 min-[1280px]:flex-none min-[1536px]:w-64 min-[1680px]:w-80
              "
              placeholder={t('kopf.titel.platzhalter')}
              aria-label={t('kopf.titel.name')}
            />
          </div>
        </Sperre>

        {/* LB-43, LB-54: Rückgängig und Wiederholen nach dem Titelfeld; Sprache und Hilfe in zwei Zeilen am Ende von Zeile 1 */}
        <div className="flex shrink-0 items-center gap-1 md:gap-3 min-[1280px]:contents">
          <Sperre gesperrt={gesperrt}>
            <VerlaufKnoepfe />
          </Sperre>
          {!einzeilig && sprachGruppe}
        </div>
      </div>

      {/* Zeile 2 */}
      <div className="flex h-[52px] items-center justify-between gap-1 px-2 min-[360px]:px-3 md:h-12 md:gap-3 md:px-4 min-[1280px]:contents">
        <Sperre gesperrt={gesperrt}>
          {/* Freier Raum zwischen Rückgängig/Wiederholen und Darstellung (nur eine Zeile) */}
          <div className="hidden flex-1 min-[1280px]:block" />

          <DetailSlider />

          {/* Freier Raum zwischen Darstellung und Auswertung (zwei Zeilen am Rechner) */}
          <div className="hidden flex-1 min-[768px]:block min-[1280px]:hidden" />
          {trenner('hidden min-[1280px]:block')}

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
            {t('kopf.auswertung')}
          </button>
          {trenner('hidden md:block')}

          {/* Dateien */}
          <div data-intro="speichern" className="flex items-center md:gap-1">
            <ToolbarButton aktion="neu" onClick={handleNew} icon={<FilePlus className="w-4 h-4" />} label={t('kopf.neu')} />
            <ToolbarButton aktion="laden" onClick={handleLoad} icon={<FolderOpen className="w-4 h-4" />} label={t('kopf.laden')} />
            <ToolbarButton aktion="speichern" onClick={handleSave} icon={<Save className="w-4 h-4" />} label={t('kopf.speichern')} primary />
          </div>
        </Sperre>
        {einzeilig && sprachGruppe}
      </div>
    </header>
  );
}

function ToolbarButton({
  aktion,
  onClick,
  icon,
  label,
  primary,
}: {
  /** SP-42: Der Fokus nach „Neu“ findet den Knopf über diese Kennung, nicht über seinen sichtbaren Namen */
  aktion: 'neu' | 'laden' | 'speichern';
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      data-aktion={aktion}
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
