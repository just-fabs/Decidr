import { useEffect } from 'react';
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
  // LB-45, LB-32: Strg+Z, Strg+Umschalt+Z, Strg+Y, Entf und Rücktaste in der ganzen App
  useTastenkuerzel();
  // LB-62: Erststart, solange der Baum aus einer leeren Frage besteht; eine gewählte Frage bleibt im Baum,
  // damit er beim Leeren des Textes nicht unter dem Cursor verschwindet
  const erststart = useDecisionStore(
    (s) => istErststart(s.nodes, s.edges) && s.selectedNodeId === null && s.selectedEdgeId === null,
  );

  // AW-49: Wechselt die Fensterbreite über 768 px, folgt der Reiter dem Zustand offen/zu
  useEffect(() => {
    passeReiterAn();
  }, [handy, passeReiterAn]);

  // Restore from localStorage on mount
  useEffect(() => {
    const saved = autoRestore();
    if (saved) {
      loadTree(saved);
    }
  }, [loadTree]);

  // Auto-save to localStorage on changes
  useEffect(() => {
    const data = toFileSchema();
    autoSave(data);
  }, [nodes, edges, title, toFileSchema]);

  return (
    <ReactFlowProvider>
      <div className="flex flex-col h-dvh w-screen overflow-hidden bg-neutral-925">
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
            className={`pointer-events-none absolute inset-y-0 left-0 z-30 flex items-end justify-center px-4 pb-6 max-md:pb-[172px] ${
              !handy && (auswertungOffen || bearbeitenOffen) ? 'right-0 md:right-80 lg:right-96' : 'right-0'
            }`}
          >
            <Meldung />
          </div>
        </div>
        {/* LB-86: dauerhaft vorhanden, liest Meldungen und Rückgängig/Wiederholen vor */}
        <Statusbereich />
      </div>
    </ReactFlowProvider>
  );
}
