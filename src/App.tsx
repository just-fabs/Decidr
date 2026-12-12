import { useEffect, useRef } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import Canvas from '@/components/Canvas';
import ErstStart from '@/components/ErstStart';
import Toolbar from '@/components/Toolbar';
import SidePanel from '@/components/SidePanel';
import { AuswertungInhalt, AuswertungLeiste, Reiterleiste } from '@/components/Auswertung';
import { useIstHandy } from '@/hooks/useIstHandy';
import { useDecisionStore } from '@/store/useDecisionStore';
import { autoSave, autoRestore } from '@/utils/localStorage';
import { istErststart } from '@/utils/baum';
import Rundgang from '@/intro/Rundgang';
import Hilfe from '@/intro/Hilfe';
import { introGesehen } from '@/intro/merker';
import { useRundgang } from '@/intro/useRundgang';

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
  // LB-62: Erststart, solange der Baum aus einer leeren Frage besteht; eine gewählte Frage bleibt im Baum,
  // damit er beim Leeren des Textes nicht unter dem Cursor verschwindet
  const erststart = useDecisionStore(
    (s) => istErststart(s.nodes, s.edges) && s.selectedNodeId === null && s.selectedEdgeId === null,
  );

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
        {/* `contents`: kein eigenes Kästchen, nur `inert` für alles unter Rundgang oder Hilfe (IN-15, IN-41) */}
        <div inert={tourAktiv || hilfeOffen} className="contents">
        <Toolbar />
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
            {erststart ? <ErstStart /> : <Canvas />}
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
        </div>
        </div>
        <Hilfe />
        <Rundgang />
      </div>
    </ReactFlowProvider>
  );
}
