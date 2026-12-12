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
import { NAME_OHNE, berechneWertung, markierterWegId, wirksameFrageId } from '@/utils/auswertung';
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

/** AW-36: Marke „Vorne“ vor dem Namen (11 px, 700, Fläche #c2410c, Text weiß) */
function VorneMarke() {
  return (
    <span className="shrink-0 rounded-full bg-aw-vorne px-1.5 py-px text-[11px] font-bold leading-4 text-white">
      Vorne
    </span>
  );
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
  // AW-35/36: nur der Weg zur vorderen Option der ausgewerteten Frage, nur bei offener Auswertung
  const markiert = useDecisionStore(
    (s) =>
      s.auswertungOffen &&
      markierterWegId(wirksameFrageId(s.nodes, s.edges, s.auswertungFrageId), s.edges) === id,
  );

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

  // LB-5: Eine Option ohne Namen trägt die Beschriftung „Option ohne Namen“
  const echterName = (data?.label ?? '').trim();
  const label = echterName === '' ? NAME_OHNE : data?.label ?? '';
  const namenlos = echterName === '';
  const reasoning = data?.reasoning || '';
  const pros = data?.pros || [];
  const cons = data?.cons || [];

  // Gleiche Rechenregel wie die Auswertung (AW-14, AW-17)
  const { pro: proSum, con: conSum, gesamt: totalScore, bewertet: hasScore } = berechneWertung(pros, cons);

  // Edge stroke color
  // AW-39/40: Markierung überschreibt die Farbe der Zielfrage, „gewählt“ überschreibt die Markierung
  const strokeColor = selected
    ? '#d4d4d4'
    : markiert
      ? '#f97316'
      : targetColor.linie;

  // Label background classes
  const labelBgClasses = selected
    ? 'bg-neutral-400/30 text-neutral-100 border border-neutral-300/40'
    : markiert
      ? `${targetColorIndex !== 0 ? targetColor.bg : 'bg-neutral-700/80'} text-neutral-200 border-2 border-aw-orange`
      : targetColorIndex !== 0
      ? `${targetColor.bg} text-neutral-200 border ${targetColor.border}`
      : 'bg-neutral-700/80 text-neutral-300 border border-neutral-600/50 hover:bg-neutral-600/80';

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
        strokeWidth={markiert ? 3 : selected ? 2.5 : 2}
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
      {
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
            className={`flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-200`}
            style={{ minHeight: labelHeight }}
          >
            {/* Simple + Normal: compact pill */}
            {viewMode !== 'detailed' && (
              <span
                className={`text-xs font-medium px-2.5 py-1 rounded-full transition-colors duration-200 inline-flex items-center gap-1.5 whitespace-nowrap ${labelBgClasses}`}
              >
                {markiert && <VorneMarke />}
                {namenlos ? <span className="italic text-aw-grau">{label}</span> : label}
                {viewMode === 'normal' && hasScore && (
                  <span
                    className={`font-bold ${
                      totalScore > 0
                        ? 'text-neutral-300'
                        : totalScore < 0
                          ? 'text-neutral-300'
                          : 'text-neutral-400'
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
                  {markiert && <VorneMarke />}
                  <span className={`truncate ${namenlos ? 'italic text-aw-grau' : ''}`}>{label}</span>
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
                      <div key={item.id} className="flex items-center gap-1.5 text-neutral-300">
                        <ThumbsUp className="w-3 h-3 shrink-0" />
                        <span className="text-neutral-300 flex-1 truncate">{item.text}</span>
                        <span className="font-semibold shrink-0">+{item.weight}</span>
                      </div>
                    ))}
                    <div className="text-right text-neutral-300 font-medium">
                      dafür {proSum}
                    </div>
                  </div>
                )}

                {/* Contra items */}
                {cons.length > 0 && (
                  <div className="mt-1 space-y-0.5">
                    {cons.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5 text-neutral-300">
                        <ThumbsDown className="w-3 h-3 shrink-0" />
                        <span className="text-neutral-300 flex-1 truncate">{item.text}</span>
                        <span className="font-semibold shrink-0">-{item.weight}</span>
                      </div>
                    ))}
                    <div className="text-right text-neutral-300 font-medium">
                      dagegen {conSum}
                    </div>
                  </div>
                )}

                {/* Total score */}
                {hasScore && (
                  <div className="flex items-center justify-between border-t border-neutral-600/50 mt-1.5 pt-1.5">
                    <span className="text-neutral-400 font-medium">Wertung</span>
                    <span
                      className={`font-bold ${
                        totalScore > 0
                          ? 'text-neutral-300'
                          : totalScore < 0
                            ? 'text-neutral-300'
                            : 'text-neutral-400'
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
      }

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
            className="px-3 py-2 rounded-lg bg-neutral-700 border border-neutral-600 text-xs text-neutral-200 shadow-xl min-w-[150px] max-w-[250px] whitespace-pre-wrap break-words"
          >
            {reasoning}
            <div
              className="absolute top-full left-1/2 -translate-x-1/2 -mt-px
                w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px]
                border-l-transparent border-r-transparent border-t-neutral-700"
            />
          </div>,
          document.body,
        )}
    </>
  );
}

export default memo(DecisionEdgeComponent);
