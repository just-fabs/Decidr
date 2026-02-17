import { memo, useCallback, useState } from 'react';
import {
  BaseEdge,
  getBezierPath,
  type EdgeProps,
  type Edge,
} from '@xyflow/react';
import { HelpCircle, ThumbsUp, ThumbsDown } from 'lucide-react';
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
  const pros = data?.pros || [];
  const cons = data?.cons || [];

  const proSum = pros.reduce((sum, item) => sum + item.weight, 0);
  const conSum = cons.reduce((sum, item) => sum + item.weight, 0);
  const totalScore = proSum - conSum;
  const hasScore = proSum > 0 || conSum > 0;

  // Edge stroke color based on target node color
  const strokeColor = selected
    ? '#38bdf8'
    : targetColorIndex !== 0
      ? targetColor.hex
      : '#475569';

  // Label background classes based on target node color
  const labelBgClasses = selected
    ? 'bg-sky-500/30 text-sky-200 border border-sky-400/40'
    : targetColorIndex !== 0
      ? `${targetColor.bg} text-slate-200 border ${targetColor.border}`
      : 'bg-slate-700/80 text-slate-300 border border-slate-600/50 hover:bg-slate-600/80';

  // Compute foreignObject dimensions based on view mode
  let labelHeight = 28;
  let labelWidth = 180;
  if (viewMode === 'detailed' && hasScore) {
    labelHeight = 28 + pros.length * 22 + cons.length * 22 + (pros.length > 0 ? 20 : 0) + (cons.length > 0 ? 20 : 0) + (hasScore ? 24 : 0);
    labelWidth = 240;
  } else if (viewMode === 'normal' && hasScore) {
    labelHeight = 28;
  }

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
          x={labelX - labelWidth / 2}
          y={labelY - labelHeight / 2}
          width={labelWidth}
          height={labelHeight}
          requiredExtensions="http://www.w3.org/1999/xhtml"
        >
          <div
            onClick={handleClick}
            className="flex flex-col items-center justify-center h-full cursor-pointer transition-all duration-200"
          >
            {/* Simple + Normal: compact label */}
            {viewMode !== 'detailed' && (
              <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full transition-colors duration-200 inline-flex items-center gap-1.5 ${labelBgClasses}`}>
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
                {viewMode === 'normal' && hasScore && (
                  <span className={`font-bold ml-1 ${
                    totalScore > 0 ? 'text-emerald-400' : totalScore < 0 ? 'text-rose-400' : 'text-slate-400'
                  }`}>
                    {totalScore > 0 ? '+' : ''}{totalScore}
                  </span>
                )}
              </span>
            )}

            {/* Detailed: expanded card with pro/contra */}
            {viewMode === 'detailed' && (
              <div className={`rounded-lg px-3 py-2 w-full text-xs ${labelBgClasses}`}>
                {/* Header with label + tooltip */}
                <div className="flex items-center gap-1.5 font-medium mb-1">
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
                  <span>{label}</span>
                </div>

                {/* Pro items */}
                {pros.length > 0 && (
                  <div className="space-y-0.5 mt-1">
                    {pros.map((item) => (
                      <div key={item.id} className="flex items-center gap-1 text-emerald-400">
                        <ThumbsUp className="w-3 h-3 shrink-0" />
                        <span className="text-slate-300 flex-1 truncate">{item.text}</span>
                        <span className="font-semibold shrink-0">+{item.weight}</span>
                      </div>
                    ))}
                    <div className="text-right text-emerald-400 font-medium">
                      Summe: +{proSum}
                    </div>
                  </div>
                )}

                {/* Contra items */}
                {cons.length > 0 && (
                  <div className="space-y-0.5 mt-1">
                    {cons.map((item) => (
                      <div key={item.id} className="flex items-center gap-1 text-rose-400">
                        <ThumbsDown className="w-3 h-3 shrink-0" />
                        <span className="text-slate-300 flex-1 truncate">{item.text}</span>
                        <span className="font-semibold shrink-0">-{item.weight}</span>
                      </div>
                    ))}
                    <div className="text-right text-rose-400 font-medium">
                      Summe: -{conSum}
                    </div>
                  </div>
                )}

                {/* Total score */}
                {hasScore && (
                  <div className="flex items-center justify-between border-t border-slate-600/50 mt-1 pt-1">
                    <span className="text-slate-400 font-medium">Gesamt:</span>
                    <span className={`font-bold ${
                      totalScore > 0 ? 'text-emerald-400' : totalScore < 0 ? 'text-rose-400' : 'text-slate-400'
                    }`}>
                      {totalScore > 0 ? '+' : ''}{totalScore}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </foreignObject>
      )}
    </>
  );
}

export default memo(DecisionEdgeComponent);
