import { memo, useCallback } from 'react';
import {
  BaseEdge,
  getBezierPath,
  type EdgeProps,
  type Edge,
} from '@xyflow/react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { DecisionEdgeData } from '@/types';

type DecisionEdgeType = Edge<DecisionEdgeData, 'decision'>;

function DecisionEdgeComponent({
  id,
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

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: selected ? '#38bdf8' : '#475569',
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
          x={labelX - 80}
          y={labelY - (showReasoning ? 28 : 14)}
          width={160}
          height={showReasoning ? 56 : 28}
          requiredExtensions="http://www.w3.org/1999/xhtml"
        >
          <div
            onClick={handleClick}
            className={`
              flex flex-col items-center justify-center h-full cursor-pointer
              transition-all duration-200
            `}
          >
            <span
              className={`
                text-xs font-medium px-2.5 py-0.5 rounded-full
                transition-colors duration-200
                ${selected
                  ? 'bg-sky-500/30 text-sky-200 border border-sky-400/40'
                  : 'bg-slate-700/80 text-slate-300 border border-slate-600/50 hover:bg-slate-600/80'
                }
              `}
            >
              {label}
            </span>
            {showReasoning && (
              <span className="text-[10px] text-slate-400 mt-1 max-w-[150px] text-center truncate">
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
