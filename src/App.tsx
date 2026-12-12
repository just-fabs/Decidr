import { useEffect } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import Canvas from '@/components/Canvas';
import Toolbar from '@/components/Toolbar';
import SidePanel from '@/components/SidePanel';
import { AuswertungInhalt, AuswertungLeiste, Reiterleiste } from '@/components/Auswertung';
import { useIstHandy } from '@/hooks/useIstHandy';
import { useDecisionStore } from '@/store/useDecisionStore';
import { autoSave, autoRestore } from '@/utils/localStorage';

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
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-neutral-925">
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
            <Canvas />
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
        </div>
      </div>
    </ReactFlowProvider>
  );
}
