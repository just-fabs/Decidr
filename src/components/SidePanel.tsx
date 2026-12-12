import { useId } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { bezugFrage, bezugOption, loeschFrage } from '@/utils/woerter';
import NodeEditor from './NodeEditor';
import EdgeEditor from './EdgeEditor';

/**
 * Leiste „Frage“ / „Option“ am Rechner (LB-67 bis LB-70, LB-84).
 * Sie liegt in der Fläche unter der Kopfleiste, nicht mehr bei `top: 0` (C7, L7 belegt).
 */
export default function SidePanel() {
  const titelId = useId();
  const selectedNodeId = useDecisionStore((s) => s.selectedNodeId);
  const selectedEdgeId = useDecisionStore((s) => s.selectedEdgeId);
  const clearSelection = useDecisionStore((s) => s.clearSelection);
  const deleteNode = useDecisionStore((s) => s.deleteNode);
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);

  const isOpen = selectedNodeId !== null || selectedEdgeId !== null;

  const node = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : undefined;
  const edge = selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) : undefined;

  // Check if selected node is the root (no incoming edges)
  const isRoot = selectedNodeId
    ? !edges.some((e) => e.target === selectedNodeId)
    : false;

  const bezug = node ? bezugFrage(node, edges) : edge ? bezugOption(edge, nodes) : null;

  // LB-74: Esc schließt die Leiste; der Fokus geht zurück auf die Frage bzw. Option im Baum.
  // Erst fokussieren, dann schließen: Die geschlossene Leiste ist `inert`, ein Fokus darin ginge verloren.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !isOpen) return;
    e.preventDefault();
    const sel = node
      ? `.react-flow__node[data-id="${CSS.escape(node.id)}"]`
      : edge
        ? `.react-flow__edge[data-id="${CSS.escape(edge.id)}"]`
        : null;
    if (sel) document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
    clearSelection();
  };

  const handleDelete = () => {
    if (!node) return;
    if (window.confirm(loeschFrage(node, edges))) {
      deleteNode(node.id);
    }
  };

  return (
    <aside
      aria-labelledby={titelId}
      aria-hidden={!isOpen}
      inert={!isOpen}
      onKeyDown={handleKeyDown}
      className={`
        absolute top-0 right-0 h-full z-40
        w-80 lg:w-96
        bg-aw-flaeche
        border-l border-neutral-700/50
        shadow-2xl shadow-black/40
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'}
        flex flex-col
      `}
    >
      {/* Kopf: Überschrift, Bezug, Schließen (LB-68) */}
      <div className="flex items-start justify-between gap-2 border-b border-neutral-700/50 py-2 pl-4 pr-2">
        <div className="min-w-0 pt-1.5">
          <h2 id={titelId} className="text-lg font-bold leading-6 text-aw-text">
            {node ? 'Frage' : 'Option'}
          </h2>
          {bezug && <p className="break-words text-xs text-aw-grau">{bezug}</p>}
        </div>
        <button
          type="button"
          onClick={clearSelection}
          aria-label="Schließen"
          title="Schließen"
          className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Inhalt */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {selectedNodeId && <NodeEditor nodeId={selectedNodeId} />}
        {selectedEdgeId && <EdgeEditor edgeId={selectedEdgeId} />}
      </div>

      {/* Löschen: bleibt in Schritt 1 mit Browser-Dialog und in Rot */}
      {node && !isRoot && (
        <div className="px-4 py-3 border-t border-neutral-700/50">
          <button
            type="button"
            onClick={handleDelete}
            className="
              aw-fokus flex items-center justify-center gap-2 w-full
              min-h-9 px-4 py-2 rounded-md text-sm font-semibold
              text-rose-300 bg-rose-500/10 border border-rose-400/60
              hover:bg-rose-500/20 hover:text-rose-200
            "
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Frage löschen
          </button>
        </div>
      )}
    </aside>
  );
}
