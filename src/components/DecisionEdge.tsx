import { memo, useCallback, useRef } from 'react';
import {
  type EdgeProps,
  type Edge,
  useReactFlow,
} from '@xyflow/react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import HinweisKnopf from './HinweisKnopf';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { DecisionEdgeData } from '@/types';
import { berechneWertung, markierterWegId, nameOhne, wirksameFrageId, zahl } from '@/utils/auswertung';
import { useT } from '@/i18n';
import { istPlatzhalter } from '@/utils/baum';
import { farbeVon, farbIndexVon } from '@/types';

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
  const t = useT();
  return (
    <span className="shrink-0 rounded-full bg-aw-vorne px-1.5 py-px text-[11px] font-bold leading-4 text-white">
      {t('aw.marke.vorne')}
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
  const t = useT();
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectEdge = useDecisionStore((s) => s.selectEdge);
  const updateEdge = useDecisionStore((s) => s.updateEdge);
  const beginneZiehen = useDecisionStore((s) => s.beginneZiehen);
  const beendeZiehen = useDecisionStore((s) => s.beendeZiehen);
  const nodes = useDecisionStore((s) => s.nodes);
  const { getViewport } = useReactFlow();
  // AW-35/36: nur der Weg zur vorderen Option der ausgewerteten Frage, nur bei offener Auswertung
  const markiert = useDecisionStore(
    (s) =>
      s.auswertungOffen &&
      markierterWegId(wirksameFrageId(s.nodes, s.edges, s.auswertungFrageId), s.edges) === id,
  );

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  // Target node color for edge styling
  // LB-52: Ein Weg zu einem Platzhalter ist grau, sonst zeigt er die Farbe seiner Zielfrage
  const targetNode = nodes.find((n) => n.id === target);
  const zielIstPlatzhalter = useDecisionStore((s) => {
    const z = s.nodes.find((n) => n.id === target);
    return z ? istPlatzhalter(z, s.nodes, s.edges) : false;
  });
  const zielFarbe = zielIstPlatzhalter ? undefined : targetNode?.data.colorIndex;
  const targetColorIndex = farbIndexVon(zielFarbe);
  const targetColor = farbeVon(zielFarbe);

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
  const label = echterName === '' ? nameOhne() : data?.label ?? '';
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
          // LB-35: Ein Ziehen der Beschriftung ist ein Schritt; hier beginnt es, beim Loslassen endet es
          beginneZiehen();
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
        } else {
          beendeZiehen();
        }
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [id, offsetX, offsetY, getViewport, updateEdge, selectEdge, beginneZiehen, beendeZiehen]
  );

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
                data-optionlabel="true"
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
                    {zahl(totalScore)}
                  </span>
                )}
                {reasoning.trim() && <HinweisKnopf name={t('baum.begruendung.zeigen')} text={reasoning} />}
              </span>
            )}

            {/* Detailed: expanded card with pro/contra */}
            {viewMode === 'detailed' && (
              <div data-optionlabel="true" className={`rounded-lg px-3 py-2 w-full text-xs ${labelBgClasses}`}>
                {/* Header with label + tooltip */}
                <div className="flex items-center gap-1.5 font-medium">
                  {markiert && <VorneMarke />}
                  <span className={`truncate ${namenlos ? 'italic text-aw-grau' : ''}`}>{label}</span>
                  {reasoning.trim() && <HinweisKnopf name={t('baum.begruendung.zeigen')} text={reasoning} />}
                </div>

                {/* Pro items */}
                {pros.length > 0 && (
                  <div className="mt-1 space-y-0.5">
                    {pros.map((item) => (
                      <div key={item.id} className="flex items-center gap-1.5 text-neutral-300">
                        <ThumbsUp className="w-3 h-3 shrink-0" />
                        <span className="text-neutral-300 flex-1 truncate">{item.text}</span>
                        <span className="font-semibold shrink-0">+{zahl(item.weight)}</span>
                      </div>
                    ))}
                    <div className="text-right text-neutral-300 font-medium">
                      {t('baum.dafuer', { for: zahl(proSum) })}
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
                        <span className="font-semibold shrink-0">-{zahl(item.weight)}</span>
                      </div>
                    ))}
                    <div className="text-right text-neutral-300 font-medium">
                      {t('baum.dagegen', { against: zahl(conSum) })}
                    </div>
                  </div>
                )}

                {/* Total score */}
                {hasScore && (
                  <div className="flex items-center justify-between border-t border-neutral-600/50 mt-1.5 pt-1.5">
                    <span className="text-neutral-400 font-medium">{t('baum.wertung')}</span>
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
                      {zahl(totalScore)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </foreignObject>
      }

    </>
  );
}

export default memo(DecisionEdgeComponent);
