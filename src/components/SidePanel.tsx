import { X, Trash2, CircleDot, ArrowRightLeft } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import NodeEditor from './NodeEditor';
import EdgeEditor from './EdgeEditor';

export default function SidePanel() {
  const selectedNodeId = useDecisionStore((s) => s.selectedNodeId);
  const selectedEdgeId = useDecisionStore((s) => s.selectedEdgeId);
  const clearSelection = useDecisionStore((s) => s.clearSelection);
  const deleteNode = useDecisionStore((s) => s.deleteNode);
  const edges = useDecisionStore((s) => s.edges);

  const isOpen = selectedNodeId !== null || selectedEdgeId !== null;

  // Check if selected node is the root (no incoming edges)
  const isRoot = selectedNodeId
    ? !edges.some((e) => e.target === selectedNodeId)
    : false;

  const handleDelete = () => {
    if (!selectedNodeId) return;
    const childCount = edges.filter((e) => e.source === selectedNodeId).length;
    const message = childCount > 0
      ? `Diesen Knoten und alle ${childCount} Kindknoten löschen?`
      : 'Diesen Knoten löschen?';
    if (window.confirm(message)) {
      deleteNode(selectedNodeId);
    }
  };

  return (
    <div
      aria-hidden={!isOpen}
      className={`
        fixed top-0 right-0 h-full z-40
        w-80 lg:w-96
        bg-neutral-900/95 backdrop-blur-md
        border-l border-neutral-700/50
        shadow-2xl shadow-black/40
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'}
        flex flex-col
      `}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-700/50">
        <div className="flex items-center gap-2">
          {selectedNodeId ? (
            <>
              <CircleDot className="w-4 h-4 text-neutral-300" />
              <h2 className="text-sm font-semibold text-neutral-200">Knoten bearbeiten</h2>
            </>
          ) : (
            <>
              <ArrowRightLeft className="w-4 h-4 text-neutral-300" />
              <h2 className="text-sm font-semibold text-neutral-200">Kante bearbeiten</h2>
            </>
          )}
        </div>
        <button
          onClick={clearSelection}
          className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-200 hover:bg-neutral-700/50 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {selectedNodeId && <NodeEditor nodeId={selectedNodeId} />}
        {selectedEdgeId && <EdgeEditor edgeId={selectedEdgeId} />}
      </div>

      {/* Footer with delete */}
      {selectedNodeId && !isRoot && (
        <div className="px-4 py-3 border-t border-neutral-700/50">
          <button
            onClick={handleDelete}
            className="
              flex items-center justify-center gap-2 w-full
              px-4 py-2 rounded-lg text-sm font-medium
              text-rose-400 bg-rose-500/10 border border-rose-500/20
              hover:bg-rose-500/20 hover:text-rose-300
              transition-all duration-200
            "
          >
            <Trash2 className="w-4 h-4" />
            Knoten löschen
          </button>
        </div>
      )}
    </div>
  );
}
