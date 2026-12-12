import { memo, useCallback, useState } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Plus, MessageSquare, HelpCircle } from 'lucide-react';
import { type DecisionNodeData, NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import { FRAGE_OHNE } from '@/utils/auswertung';
import { useDecisionStore } from '@/store/useDecisionStore';

type DecisionNodeType = Node<DecisionNodeData, 'decision'>;

function DecisionNodeComponent({ id, data, selected }: NodeProps<DecisionNodeType>) {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const addNode = useDecisionStore((s) => s.addNode);
  const edges = useDecisionStore((s) => s.edges);
  const [showTooltip, setShowTooltip] = useState(false);

  const isRoot = !edges.some((e) => e.target === id);

  // LB-52: Eine Frage zeigt genau ihre eigene Farbe (keine Streifen, keine Farbe der Folgefragen)
  const colors = NODE_COLORS[(data.colorIndex ?? 0) % NODE_COLOR_COUNT];

  const handleAddChild = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      addNode(id);
    },
    [id, addNode]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      selectNode(id);
    },
    [id, selectNode]
  );

  // LB-51: Rechtsklick färbt nicht mehr; das Kontextmenü des Browsers bleibt aus
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={`
        group relative rounded-xl border shadow-lg transition-all duration-300 cursor-pointer
        ${selected
          ? 'border-neutral-300 shadow-neutral-300/20 ring-2 ring-neutral-300/30'
          : `${colors.border} hover:border-neutral-500 shadow-black/20`
        }
        ${viewMode === 'simple' ? 'min-w-[180px] max-w-[220px]' : 'min-w-[220px] max-w-[300px]'}
        ${colors.bg}
      `}
    >
      {/* Incoming handle (hidden for root) */}
      {!isRoot && (
        <Handle
          type="target"
          position={Position.Left}
          aria-hidden="true"
          className="!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700"
        />
      )}

      {/* Header: Question */}
      <div className={`
        px-3 py-2 rounded-t-xl border-b border-neutral-700/50
        ${isRoot ? colors.headerRoot : colors.headerChild}
      `}>
        <div className="flex items-start gap-2">
          <div
            className="relative mt-0.5 shrink-0"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            <HelpCircle className="w-4 h-4 text-neutral-300 cursor-help" />
            {showTooltip && data.remark && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50
                px-3 py-2 rounded-lg bg-neutral-700 border border-neutral-600
                text-xs text-neutral-200 shadow-xl
                min-w-[150px] max-w-[250px] whitespace-pre-wrap break-words
                pointer-events-none"
              >
                {data.remark}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px
                  w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px]
                  border-l-transparent border-r-transparent border-t-neutral-700" />
              </div>
            )}
          </div>
          <p className="text-sm font-semibold text-neutral-100 leading-snug break-words">
            {data.question?.trim() ? data.question : FRAGE_OHNE}
          </p>
        </div>
      </div>

      {/* Body: Bemerkung in „Normal“ und „Alles“ (R3-B1: „Klicken zum Bearbeiten“ entfällt) */}
      {viewMode !== 'simple' && data.remark && (
        <div className="px-3 py-2 space-y-1.5">
          <div className="flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border bg-neutral-700/20 border-neutral-700/30">
            <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-neutral-400" />
            <span className="text-neutral-300 break-words leading-relaxed">{data.remark}</span>
          </div>
        </div>
      )}

      {/* Add child button */}
      <button
        onClick={handleAddChild}
        className="
          absolute -right-3 top-1/2 -translate-y-1/2 z-10
          w-6 h-6 rounded-full
          bg-neutral-600 hover:bg-neutral-500 text-white
          flex items-center justify-center
          opacity-40 group-hover:opacity-100
          transition-all duration-200 hover:scale-110
          shadow-md shadow-black/30
        "
        title="Option hinzufügen"
        aria-label="Option hinzufügen"
      >
        <Plus className="w-4 h-4" />
      </button>

      {/* Outgoing handle */}
      <Handle
        type="source"
        position={Position.Right}
        aria-hidden="true"
        className="!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700"
      />
    </div>
  );
}

export default memo(DecisionNodeComponent);
