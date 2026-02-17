import { memo, useCallback, useState } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Plus, ThumbsUp, ThumbsDown, HelpCircle } from 'lucide-react';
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
      ? NODE_COLORS[0] // fallback classes for striped (gradient overrides bg)
      : NODE_COLORS[ownColorIndex];

  // Score calculations
  const proSum = (data.pros || []).reduce((sum, item) => sum + item.weight, 0);
  const conSum = (data.cons || []).reduce((sum, item) => sum + item.weight, 0);
  const totalScore = proSum - conSum;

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
      updateNode(id, { colorIndex: nextIndex });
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
          ? 'border-sky-400 shadow-sky-400/20 ring-2 ring-sky-400/30'
          : `${colors.border} hover:border-slate-500 shadow-black/20`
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
          className="!w-3 !h-3 !bg-sky-400 !border-2 !border-slate-700"
        />
      )}

      {/* Header: Question */}
      <div className={`
        px-3 py-2 rounded-t-xl border-b border-slate-700/50
        ${isRoot ? colors.headerRoot : colors.headerChild}
      `}>
        <div className="flex items-start gap-2">
          <div
            className="relative mt-0.5 shrink-0"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            <HelpCircle className="w-4 h-4 text-sky-400 cursor-help" />
            {showTooltip && data.remark && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50
                px-3 py-2 rounded-lg bg-slate-700 border border-slate-600
                text-xs text-slate-200 shadow-xl
                min-w-[150px] max-w-[250px] whitespace-pre-wrap break-words
                pointer-events-none"
              >
                {data.remark}
                <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px
                  w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px]
                  border-l-transparent border-r-transparent border-t-slate-700" />
              </div>
            )}
          </div>
          <p className="text-sm font-semibold text-slate-100 leading-snug break-words">
            {data.question || 'Neue Frage'}
          </p>
        </div>
      </div>

      {/* Body: Details based on view mode */}
      {viewMode !== 'simple' && (
        <div className="px-3 py-2 space-y-1.5">
          {/* Normal view: show total score */}
          {viewMode === 'normal' && (proSum > 0 || conSum > 0) && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Wertung:</span>
              <span className={`font-semibold ${
                totalScore > 0 ? 'text-emerald-400' : totalScore < 0 ? 'text-rose-400' : 'text-slate-400'
              }`}>
                {totalScore > 0 ? '+' : ''}{totalScore}
              </span>
            </div>
          )}

          {/* Detailed view: show individual pro/contra items with weights */}
          {viewMode === 'detailed' && (
            <>
              {data.pros.length > 0 && (
                <div className="space-y-1">
                  {data.pros.map((item) => (
                    <div key={item.id} className="flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border bg-emerald-500/10 border-emerald-500/20">
                      <ThumbsUp className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-400" />
                      <span className="text-slate-300 break-words leading-relaxed flex-1">{item.text}</span>
                      <span className="text-emerald-400 font-semibold shrink-0">+{item.weight}</span>
                    </div>
                  ))}
                  <div className="text-xs text-right text-emerald-400 font-medium pr-1">
                    Summe: +{proSum}
                  </div>
                </div>
              )}

              {data.cons.length > 0 && (
                <div className="space-y-1">
                  {data.cons.map((item) => (
                    <div key={item.id} className="flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border bg-rose-500/10 border-rose-500/20">
                      <ThumbsDown className="w-3.5 h-3.5 mt-0.5 shrink-0 text-rose-400" />
                      <span className="text-slate-300 break-words leading-relaxed flex-1">{item.text}</span>
                      <span className="text-rose-400 font-semibold shrink-0">-{item.weight}</span>
                    </div>
                  ))}
                  <div className="text-xs text-right text-rose-400 font-medium pr-1">
                    Summe: -{conSum}
                  </div>
                </div>
              )}

              {(proSum > 0 || conSum > 0) && (
                <div className="flex items-center justify-between text-xs border-t border-slate-700/50 pt-1.5">
                  <span className="text-slate-400 font-medium">Gesamt:</span>
                  <span className={`font-bold ${
                    totalScore > 0 ? 'text-emerald-400' : totalScore < 0 ? 'text-rose-400' : 'text-slate-400'
                  }`}>
                    {totalScore > 0 ? '+' : ''}{totalScore}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Placeholder when no content */}
          {data.pros.length === 0 && data.cons.length === 0 && (
            <p className="text-xs text-slate-500 italic">Klicken zum Bearbeiten</p>
          )}
        </div>
      )}

      {/* Add child button */}
      <button
        onClick={handleAddChild}
        className="
          absolute -right-3 top-1/2 -translate-y-1/2 z-10
          w-6 h-6 rounded-full
          bg-sky-500 hover:bg-sky-400 text-white
          flex items-center justify-center
          opacity-40 group-hover:opacity-100
          transition-all duration-200 hover:scale-110
          shadow-md shadow-sky-500/30
        "
        title="Kind-Knoten hinzufügen"
      >
        <Plus className="w-4 h-4" />
      </button>

      {/* Outgoing handle */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-sky-400 !border-2 !border-slate-700"
      />
    </div>
  );
}

export default memo(DecisionNodeComponent);
