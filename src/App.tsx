import { useEffect, useRef, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import Canvas from '@/components/Canvas';
import ErstStart from '@/components/ErstStart';
import Toolbar from '@/components/Toolbar';
import SidePanel from '@/components/SidePanel';
import { AuswertungInhalt, AuswertungLeiste, Reiterleiste } from '@/components/Auswertung';
import { useIstHandy } from '@/hooks/useIstHandy';
import { useTastenkuerzel } from '@/hooks/useTastenkuerzel';
import Meldung, { Statusbereich } from '@/components/Meldung';
import { useDecisionStore } from '@/store/useDecisionStore';
import { autoSave, autoRestore } from '@/utils/localStorage';
import { istErststart } from '@/utils/baum';
import Rundgang from '@/intro/Rundgang';
import Hilfe from '@/intro/Hilfe';
import { introGesehen } from '@/intro/merker';
import { useRundgang } from '@/intro/useRundgang';

/** Übersichtskarte von React Flow: 200 × 150 px, 15 px Rand (LB-28: Die Meldung verdeckt sie nicht) */
const MINIMAP_UNTEN = 15 + 150 + 16;
/** Ab dieser Breite der Baumfläche passen eine 480 px breite, mittige Meldung und die Übersichtskarte nebeneinander */
const BREITE_OHNE_MINIMAP = 920;

/** Höhe (bzw. Breite) eines Elements, solange es das gibt; 0, wenn nicht */
function useMasse(finde: () => HTMLElement | null | undefined, abhaengig: unknown[]): { h: number; b: number } {
  const [masse, setMasse] = useState({ h: 0, b: 0 });
  useEffect(() => {
    const el = finde();
    if (!el || typeof ResizeObserver === 'undefined') {
      setMasse((m) => (m.h === 0 && m.b === 0 ? m : { h: 0, b: 0 }));
      return;
    }
    const messe = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      const b = Math.round(el.getBoundingClientRect().width);
      setMasse((m) => (m.h === h && m.b === b ? m : { h, b }));
    };
    messe();
    const ro = new ResizeObserver(messe);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, abhaengig);
  return masse;
}

export default function App() {
  const loadTree = useDecisionStore((s) => s.loadTree);
  const toFileSchema = useDecisionStore((s) => s.toFileSchema);
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);
  const title = useDecisionStore((s) => s.title);
  const auswertungOffen = useDecisionStore((s) => s.auswertungOffen);
  const reiter = useDecisionStore((s) => s.reiter);
  const passeReiterAn = useDecisionStore((s) => s.passeReiterAn);
  const bearbeitenOffen = useDecisionStore((s) => s.selectedNodeId !== null || s.selectedEdgeId !== null);
  const handy = useIstHandy();
  // Intro: Rundgang und Hilfe sperren die App darunter (IN-15), das Sichern ruht in der Wiederholung (IN-43)
  const tourAktiv = useRundgang((s) => s.aktiv);
  const hilfeOffen = useRundgang((s) => s.hilfeOffen);
  const autosaveAus = useRundgang((s) => s.autosaveAus);
  const gestartet = useRef(false);
  // LB-45, LB-32: Strg+Z, Strg+Umschalt+Z, Strg+Y, Entf und Rücktaste in der ganzen App
  useTastenkuerzel();
  // LB-62: Erststart, solange der Baum aus einer leeren Frage besteht; eine gewählte Frage bleibt im Baum,
  // damit er beim Leeren des Textes nicht unter dem Cursor verschwindet
  const erststart = useDecisionStore(
    (s) => istErststart(s.nodes, s.edges) && s.selectedNodeId === null && s.selectedEdgeId === null,
  );

  // LB-28, S3-2, S3-7: Die Meldung weicht aus, statt etwas zu verdecken (Eingabefeld, Blatt, Übersichtskarte)
  const meldungNr = useDecisionStore((s) => s.meldung?.nr ?? 0);
  const meldungFlaeche = useRef<HTMLDivElement>(null);
  const meldungKarte = useMasse(() => meldungFlaeche.current?.firstElementChild as HTMLElement | null, [meldungNr]);
  const blatt = useMasse(() => document.querySelector<HTMLElement>('[data-blatt]'), [handy, bearbeitenOffen, reiter]);
  const flaeche = useMasse(() => meldungFlaeche.current, [handy, auswertungOffen, bearbeitenOffen]);
  const leisteOffen = !handy && (auswertungOffen || bearbeitenOffen);
  let meldungUnten: number;
  if (handy) {
    // Erststart: keine Zoom-Knöpfe, die Meldung liegt ganz unten; das Blatt: die Meldung steht darüber; sonst über den Zoom-Knöpfen
    if (erststart) meldungUnten = 16;
    else if (blatt.h > 0 && bearbeitenOffen) meldungUnten = blatt.h + 16;
    else meldungUnten = 172;
  } else {
    // Rechner: Ist die Fläche zu schmal für Meldung und Übersichtskarte nebeneinander, steht die Meldung über der Karte
    meldungUnten = !erststart && flaeche.b > 0 && flaeche.b < BREITE_OHNE_MINIMAP ? MINIMAP_UNTEN : 24;
  }
  const erststartUnten = handy && erststart && meldungNr > 0 ? meldungKarte.h + 16 + 16 : 0;

  // AW-49: Wechselt die Fensterbreite über 768 px, folgt der Reiter dem Zustand offen/zu
  useEffect(() => {
    passeReiterAn();
  }, [handy, passeReiterAn]);

  // Restore from localStorage on mount.
  // Intro IN-1: Ohne Autosave und ohne Merker lädt das Beispiel und der Rundgang startet; sonst nie von selbst.
  // Der Wächter verhindert, dass der doppelte Effekt im StrictMode den frisch gesicherten Stand erneut liest.
  useEffect(() => {
    if (gestartet.current) return;
    gestartet.current = true;
    const saved = autoRestore();
    if (saved) {
      loadTree(saved);
    } else if (!introGesehen()) {
      useRundgang.getState().starteErstlauf();
    }
  }, [loadTree]);

  // Auto-save to localStorage on changes
  useEffect(() => {
    if (autosaveAus) return;
    const data = toFileSchema();
    autoSave(data);
  }, [nodes, edges, title, toFileSchema, autosaveAus]);

  return (
    <ReactFlowProvider>
      <div className="flex flex-col h-dvh w-screen overflow-hidden bg-neutral-925">
        {/* Die Kopfleiste sperrt sich selbst (`inert` je Gruppe): Der Sprachumschalter bleibt bedienbar (SP-33) */}
        <Toolbar />
        {/* `contents`: kein eigenes Kästchen, nur `inert` für alles unter Rundgang oder Hilfe (IN-15, IN-41) */}
        <div inert={tourAktiv || hilfeOffen} className="contents">
        {handy && <Reiterleiste />}
        <div className="flex-1 min-h-0 relative flex">
          {/* Baumfläche: bleibt immer an derselben Stelle im Baum, damit React Flow beim
              Wechsel Rechner/Handy nicht neu startet (Zoom und Lage bleiben, AW-4) */}
          <div
            id="baum-flaeche"
            role={handy ? 'tabpanel' : undefined}
            aria-labelledby={handy ? 'reiter-baum' : undefined}
            inert={handy && reiter === 'auswertung'}
            className={`relative min-w-0 flex-1 ${handy && reiter === 'auswertung' ? 'pointer-events-none opacity-0' : ''}`}
          >
            {erststart ? <ErstStart untenFrei={erststartUnten} /> : <Canvas />}
          </div>
          {handy ? (
            reiter === 'auswertung' && (
              <div
                id="auswertung"
                data-intro="auswertung"
                role="tabpanel"
                aria-labelledby="reiter-auswertung"
                inert={bearbeitenOffen}
                className="absolute inset-0 overflow-y-auto bg-aw-flaeche px-4 py-4 text-aw-text"
              >
                <AuswertungInhalt handy />
              </div>
            )
          ) : (
            auswertungOffen && <AuswertungLeiste inert={bearbeitenOffen} />
          )}
          <SidePanel />
          {/* LB-28, LB-75: Meldung unten, mittig über der Baumfläche; am Rechner schmaler um die Leiste, die über der Auswertung liegt.
              Am Handy 16 px Rand und über den Zoom-Knöpfen. */}
          <div
            ref={meldungFlaeche}
            style={{ paddingBottom: meldungUnten }}
            className={`pointer-events-none absolute inset-y-0 left-0 z-30 flex items-end justify-center px-4 ${
              leisteOffen ? 'right-0 md:right-80 lg:right-96' : 'right-0'
            }`}
          >
            <Meldung />
          </div>
        </div>
        </div>
        <Hilfe />
        <Rundgang />
        {/* LB-86: dauerhaft vorhanden, liest Meldungen und Rückgängig/Wiederholen vor; bewusst außerhalb von `inert` */}
        <Statusbereich />
      </div>
    </ReactFlowProvider>
  );
}
