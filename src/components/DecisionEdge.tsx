import { memo, useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  type EdgeProps,
  type Edge,
  useReactFlow,
} from '@xyflow/react';
import { HelpCircle, ThumbsUp, ThumbsDown } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { DecisionEdgeData } from '@/types';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';

type DecisionEdgeType = Edge<DecisionEdgeData, 'decision'>;

/** Build a two-segment cubic bezier that routes through (mx,my). */
function twoSegmentPath(
  sx: number, sy: number,
  mx: number, my: number,
  tx: number, ty: number,
): string {
  const o1 = Math.max(Math.abs(mx - sx) * 0.5, 30);
  const o2 = Math.max(Math.abs(tx - mx) * 0.5, 30);
  return [
    `M ${sx},${sy}`,
    `C ${sx + o1},${sy} ${mx - o1},${my} ${mx},${my}`,
    `C ${mx + o2},${my} ${tx - o2},${ty} ${tx},${ty}`,
  ].join(' ');
}

function DecisionEdgeComponent({
  id,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
  selected,
}: EdgeProps<DecisionEdgeType>) {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectEdge = useDecisionStore((s) => s.selectEdge);
  const updateEdge = useDecisionStore((s) => s.updateEdge);
  const nodes = useDecisionStore((s) => s.nodes);
  const { getViewport } = useReactFlow();

  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Target node color for edge styling
  const targetNode = nodes.find((n) => n.id === target);
  const targetColorIndex = (targetNode?.data.colorIndex ?? 0) % NODE_COLOR_COUNT;
  const targetColor = NODE_COLORS[targetColorIndex];

  // Label offsets (drag position)
  const offsetX = data?.labelOffsetX ?? 0;
  const offsetY = data?.labelOffsetY ?? 0;

  // Default midpoint + applied offset
  const defaultMidX = (sourceX + targetX) / 2;
  const defaultMidY = (sourceY + targetY) / 2;
  const labelX = defaultMidX + offsetX;
  const labelY = defaultMidY + offsetY;

  // Edge path routes through the label position
  const edgePath = twoSegmentPath(sourceX, sourceY, labelX, labelY, targetX, targetY);

  const label = data?.label || '';
  const reasoning = data?.reasoning || '';
  const pros = data?.pros || [];
  const cons = data?.cons || [];

  const proSum = pros.reduce((sum, item) => sum + item.weight, 0);
  const conSum = cons.reduce((sum, item) => sum + item.weight, 0);
  const totalScore = proSum - conSum;
  const hasScore = proSum > 0 || conSum > 0;

  // Edge stroke color
  const strokeColor = selected
    ? '#38bdf8'
    : targetColorIndex !== 0
      ? targetColor.hex
      : '#475569';

  // Label background classes
  const labelBgClasses = selected
    ? 'bg-sky-500/30 text-sky-200 border border-sky-400/40'
    : targetColorIndex !== 0
      ? `${targetColor.bg} text-slate-200 border ${targetColor.border}`
      : 'bg-slate-700/80 text-slate-300 border border-slate-600/50 hover:bg-slate-600/80';

  // --- foreignObject dimensions ---
  let labelHeight = 32;
  let labelWidth = 180;

  if (viewMode === 'detailed' && hasScore) {
    // Card: padding (16) + header (22) + pro section + con section + total
    labelHeight = 16 + 22;
    if (pros.length > 0) labelHeight += 4 + pros.length * 20 + 22; // mt-1 + items + sum
    if (cons.length > 0) labelHeight += 4 + cons.length * 20 + 22;
    if (hasScore) labelHeight += 8 + 22; // border-t margin + total line
    labelWidth = 240;
  }

  // --- Drag handlers ---
  const handleLabelMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // Only left click
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      isDraggingRef.current = false;

      const startX = e.clientX;
      const startY = e.clientY;
      dragStartRef.current = { x: startX, y: startY, ox: offsetX, oy: offsetY };

      const handleMouseMove = (moveE: MouseEvent) => {
        const dx = moveE.clientX - startX;
        const dy = moveE.clientY - startY;
        if (!isDraggingRef.current && Math.abs(dx) + Math.abs(dy) > 4) {
          isDraggingRef.current = true;
        }
        if (isDraggingRef.current) {
          const { zoom } = getViewport();
          updateEdge(id, {
            labelOffsetX: dragStartRef.current.ox + dx / zoom,
            labelOffsetY: dragStartRef.current.oy + dy / zoom,
          });
        }
      };

      const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        if (!isDraggingRef.current) {
          selectEdge(id);
        }
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [id, offsetX, offsetY, getViewport, updateEdge, selectEdge]
  );

  // --- Tooltip handlers (portal-based for reliable SVG rendering) ---
  const handleTooltipEnter = useCallback((e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top });
  }, []);

  const handleTooltipLeave = useCallback(() => {
    setTooltipPos(null);
  }, []);

  // Click on the edge path itself
  const handlePathClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      selectEdge(id);
    },
    [id, selectEdge]
  );

  return (
    <>
      {/* Edge path */}
      <path
        d={edgePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={selected ? 2.5 : 2}
        style={{ transition: 'stroke 0.2s, stroke-width 0.2s' }}
      />

      {/* Invisible wider path for easier clicking */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        onClick={handlePathClick}
        style={{ cursor: 'pointer' }}
      />

      {/* Edge label */}
      {label && (
        <foreignObject
          x={labelX - labelWidth / 2}
          y={labelY - labelHeight / 2}
          width={labelWidth}
          height={labelHeight}
          style={{ overflow: 'visible' }}
          requiredExtensions="http://www.w3.org/1999/xhtml"
        >
          <div
            onMouseDown={handleLabelMouseDown}
            className={`flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-200 ${
              isDraggingRef.current ? '' : ''
            }`}
            style={{ minHeight: labelHeight }}
          >
            {/* Simple + Normal: compact pill */}
            {viewMode !== 'detailed' && (
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-full transition-colors duration-200 inline-flex items-center gap-1.5 whitespace-nowrap ${labelBgClasses}`}
              >
                {label}
                {viewMode === 'normal' && hasScore && (
                  <span
                    className={`font-bold ${
                      totalScore > 0
                        ? 'text-emerald-400'
                        : totalScore < 0
                          ? 'text-rose-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {totalScore > 0 ? '+' : ''}
                    {totalScore}
                  </span>
                )}
                {reasoning && (
                  <span
                    className="shrink-0"
                    onMouseEnter={handleTooltipEnter}
                    onMouseLeave={handleTooltipLeave}
                  >
                    <HelpCircle className="w-3 h-3 opacity-60 cursor-help" />
                  </span>
                )}
              </span>
            )}

            {/* Detailed: expanded card with pro/contra */}
            {viewMode === 'detailed' && (
              <div className={`rounded-lg px-3 py-2 w-full text-xs ${labelBgClasses}`}>
                {/* Header with label + tooltip */}
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="truncate">{label}</span>
                  {reasoning && (
                    <span
                      className="shrink-0"
                      onMouseEnter={handleTooltipEnter}
                      onMouseLeave={handleTooltipLeave}
                    >
                      <HelpCircle className="w-3 h-3 opacity-60 cursor-help" />
                    </span>
                  )}
                </div>

                {/* Pro items */}
                {pros.length > 0 && (
                  <div className="mt-1 space-y-0.5">
                    {pros.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5 text-emerald-400">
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
                  <div className="mt-1 space-y-0.5">
                    {cons.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5 text-rose-400">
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
                  <div className="flex items-center justify-between border-t border-slate-600/50 mt-1.5 pt-1.5">
                    <span className="text-slate-400 font-medium">Gesamt:</span>
                    <span
                      className={`font-bold ${
                        totalScore > 0
                          ? 'text-emerald-400'
                          : totalScore < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {totalScore > 0 ? '+' : ''}
                      {totalScore}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </foreignObject>
      )}

      {/* Tooltip via portal (renders outside SVG for reliable display) */}
      {tooltipPos &&
        reasoning &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: tooltipPos.x,
              top: tooltipPos.y - 8,
              transform: 'translate(-50%, -100%)',
              zIndex: 99999,
              pointerEvents: 'none',
            }}
            className="px-3 py-2 rounded-lg bg-slate-700 border border-slate-600 text-xs text-slate-200 shadow-xl min-w-[150px] max-w-[250px] whitespace-pre-wrap break-words"
          >
            {reasoning}
            <div
              className="absolute top-full left-1/2 -translate-x-1/2 -mt-px
                w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px]
                border-l-transparent border-r-transparent border-t-slate-700"
            />
          </div>,
          document.body,
        )}
    </>
  );
}

export default memo(DecisionEdgeComponent);
