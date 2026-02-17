import { memo, useCallback, useState } from 'react';
import {
  BaseEdge,
  getBezierPath,
  type EdgeProps,
  type Edge,
} from '@xyflow/react';
import { HelpCircle } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { DecisionEdgeData } from '@/types';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';

type DecisionEdgeType = Edge<DecisionEdgeData, 'decision'>;

function DecisionEdgeComponent({
  id,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<DecisionEdgeType>) {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectEdge = useDecisionStore((s) => s.selectEdge);
  const nodes = useDecisionStore((s) => s.nodes);
  const [showTooltip, setShowTooltip] = useState(false);

  // Get target node's color for edge label styling
  const targetNode = nodes.find((n) => n.id === target);
  const targetColorIndex = ((targetNode?.data.colorIndex ?? 0) % NODE_COLOR_COUNT);
  const targetColor = NODE_COLORS[targetColorIndex];

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      selectEdge(id);
    },
    [id, selectEdge]
  );

  const label = data?.label || '';
  const reasoning = data?.reasoning || '';
  const showReasoning = viewMode !== 'simple' && reasoning;

  // Edge stroke color based on target node color
  const strokeColor = selected
    ? '#38bdf8'
    : targetColorIndex !== 0
      ? targetColor.hex
      : '#475569';

  // Label background classes based on target node color
  const labelClasses = selected
    ? 'bg-sky-500/30 text-sky-200 border border-sky-400/40'
    : targetColorIndex !== 0
      ? `${targetColor.bg} text-slate-200 border ${targetColor.border}`
      : 'bg-slate-700/80 text-slate-300 border border-slate-600/50 hover:bg-slate-600/80';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.5 : 2,
          transition: 'stroke 0.2s, stroke-width 0.2s',
        }}
      />

      {/* Invisible wider path for easier clicking */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        onClick={handleClick}
        style={{ cursor: 'pointer' }}
      />

      {/* Edge label */}
      {label && (
        <foreignObject
          x={labelX - 90}
          y={labelY - (showReasoning ? 28 : 14)}
          width={180}
          height={showReasoning ? 56 : 28}
          requiredExtensions="http://www.w3.org/1999/xhtml"
        >
          <div
            onClick={handleClick}
            className="flex flex-col items-center justify-center h-full cursor-pointer transition-all duration-200"
          >
            <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors duration-200 inline-flex items-center gap-1.5 ${labelClasses}`}>
              {reasoning && (
                <span
                  className="relative shrink-0"
                  onMouseEnter={() => setShowTooltip(true)}
                  onMouseLeave={() => setShowTooltip(false)}
                >
                  <HelpCircle className="w-3 h-3 opacity-60 cursor-help" />
                  {showTooltip && (
                    <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50
                      px-3 py-2 rounded-lg bg-slate-700 border border-slate-600
                      text-xs text-slate-200 shadow-xl font-normal
                      min-w-[150px] max-w-[250px] whitespace-pre-wrap break-words
                      pointer-events-none block text-left"
                    >
                      {reasoning}
                      <span className="absolute top-full left-1/2 -translate-x-1/2 -mt-px
                        w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px]
                        border-l-transparent border-r-transparent border-t-slate-700 block" />
                    </span>
                  )}
                </span>
              )}
              {label}
            </span>
            {showReasoning && (
              <span className="text-[10px] text-slate-400 mt-1 max-w-[170px] text-center truncate">
                {reasoning}
              </span>
            )}
          </div>
        </foreignObject>
      )}
    </>
  );
}

export default memo(DecisionEdgeComponent);
