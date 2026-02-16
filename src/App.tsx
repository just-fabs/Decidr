import { useEffect } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import Canvas from '@/components/Canvas';
import Toolbar from '@/components/Toolbar';
import SidePanel from '@/components/SidePanel';
import { useDecisionStore } from '@/store/useDecisionStore';
import { autoSave, autoRestore } from '@/utils/localStorage';

export default function App() {
  const loadTree = useDecisionStore((s) => s.loadTree);
  const toFileSchema = useDecisionStore((s) => s.toFileSchema);
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);
  const title = useDecisionStore((s) => s.title);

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
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-925">
        <Toolbar />
        <div className="flex-1 relative">
          <Canvas />
          <SidePanel />
        </div>
      </div>
    </ReactFlowProvider>
  );
}
