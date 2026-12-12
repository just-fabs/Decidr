import { memo, useCallback, useState } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Plus, MessageSquare, HelpCircle } from 'lucide-react';
import { type DecisionNodeData, NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import { useDecisionStore } from '@/store/useDecisionStore';

type DecisionNodeType = Node<DecisionNodeData, 'decision'>;

function getStripeGradient(colorIndices: number[]): string | null {
  const unique = [...new Set(colorIndices)].sort();
  if (unique.length < 2) return null;
  const stripeWidth = 8;
  const stops = unique
    .map((ci, i) => {
      const color = NODE_COLORS[ci].hex;
      const start = i * stripeWidth;
      const end = (i + 1) * stripeWidth;
      return `${color} ${start}px, ${color} ${end}px`;
    })
    .join(', ');
  return `repeating-linear-gradient(90deg, ${stops})`;
}

function DecisionNodeComponent({ id, data, selected }: NodeProps<DecisionNodeType>) {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const addNode = useDecisionStore((s) => s.addNode);
  const updateNode = useDecisionStore((s) => s.updateNode);
  const edges = useDecisionStore((s) => s.edges);
  const nodes = useDecisionStore((s) => s.nodes);
  const [showTooltip, setShowTooltip] = useState(false);

  const isRoot = !edges.some((e) => e.target === id);

  // Compute child colors for stripe display
  const childColorIndices = edges
    .filter((e) => e.source === id)
    .map((e) => {
      const child = nodes.find((n) => n.id === e.target);
      return ((child?.data.colorIndex ?? 0) % NODE_COLOR_COUNT);
    })
    .filter((ci) => ci !== 0);

  const stripeGradient = getStripeGradient(childColorIndices);
  const singleChildColor = !stripeGradient && childColorIndices.length === 1
    ? NODE_COLORS[childColorIndices[0]]
    : null;

  // Determine which color set to use
  const ownColorIndex = (data.colorIndex ?? 0) % NODE_COLOR_COUNT;
  const hasChildColors = childColorIndices.length > 0;
  const colors = singleChildColor
    ? singleChildColor
    : hasChildColors
      ? NODE_COLORS[0]
      : NODE_COLORS[ownColorIndex];

  const handleAddChild = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      addNode(id, 'Neue Alternative');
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

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const currentIndex = (data.colorIndex ?? 0) % NODE_COLOR_COUNT;
      const nextIndex = (currentIndex + 1) % NODE_COLOR_COUNT;
      // Color this node
      updateNode(id, { colorIndex: nextIndex });
      // Propagate to all descendants
      const allEdges = useDecisionStore.getState().edges;
      const propagate = (parentId: string) => {
        for (const edge of allEdges) {
          if (edge.source === parentId) {
            updateNode(edge.target, { colorIndex: nextIndex });
            propagate(edge.target);
          }
        }
      };
      propagate(id);
    },
    [id, data.colorIndex, updateNode]
  );

  const backgroundStyle: React.CSSProperties = stripeGradient
    ? { background: stripeGradient }
    : {};

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      style={backgroundStyle}
      className={`
        group relative rounded-xl border shadow-lg transition-all duration-300 cursor-pointer
        ${selected
          ? 'border-neutral-300 shadow-neutral-300/20 ring-2 ring-neutral-300/30'
          : `${colors.border} hover:border-neutral-500 shadow-black/20`
        }
        ${viewMode === 'simple' ? 'min-w-[180px] max-w-[220px]' : 'min-w-[220px] max-w-[300px]'}
        ${!stripeGradient ? `${colors.bg} backdrop-blur-sm` : ''}
      `}
    >
      {/* Incoming handle (hidden for root) */}
      {!isRoot && (
        <Handle
          type="target"
          position={Position.Left}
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
            {data.question || 'Neue Frage'}
          </p>
        </div>
      </div>

      {/* Body: Remark in normal + detailed view */}
      {viewMode !== 'simple' && (
        <div className="px-3 py-2 space-y-1.5">
          {data.remark ? (
            <div className="flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border bg-neutral-700/20 border-neutral-700/30">
              <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-neutral-400" />
              <span className="text-neutral-300 break-words leading-relaxed">{data.remark}</span>
            </div>
          ) : (
            <p className="text-xs text-neutral-500 italic">Klicken zum Bearbeiten</p>
          )}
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
        title="Kind-Knoten hinzufügen"
      >
        <Plus className="w-4 h-4" />
      </button>

      {/* Outgoing handle */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700"
      />
    </div>
  );
}

export default memo(DecisionNodeComponent);
