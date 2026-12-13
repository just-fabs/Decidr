import { memo, useCallback, useEffect, useRef } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Plus, MessageSquare } from 'lucide-react';
import { type DecisionNodeData, farbeVon } from '@/types';
import { useT } from '@/i18n';
import { istPlatzhalter } from '@/utils/baum';
import { fokussiere } from '@/utils/fokus';
import { useDecisionStore } from '@/store/useDecisionStore';
import HinweisKnopf from './HinweisKnopf';

type DecisionNodeType = Node<DecisionNodeData, 'decision'>;

function DecisionNodeComponent({ id, data, selected }: NodeProps<DecisionNodeType>) {
  const t = useT();
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const addOption = useDecisionStore((s) => s.addOption);
  const fordereFokus = useDecisionStore((s) => s.fordereFokus);
  const fokusErledigt = useDecisionStore((s) => s.fokusErledigt);
  const wartetAufFokus = useDecisionStore((s) => s.fokus?.id === id && s.fokus.ziel === 'optionKnopf');
  const isRoot = useDecisionStore((s) => !s.edges.some((e) => e.target === id));
  // LB-11: Platzhalter ergibt sich aus den Daten
  const platzhalter = useDecisionStore((s) => {
    const node = s.nodes.find((n) => n.id === id);
    return node ? istPlatzhalter(node, s.nodes, s.edges) : false;
  });
  // LB-14: Solange der Platzhalter gewählt ist, zeigt der Baum ihn als Fragekarte
  const gewaehlt = useDecisionStore((s) => s.selectedNodeId === id);
  const optionKnopf = useRef<HTMLButtonElement>(null);

  // LB-7, LB-64, LB-74: Fokus auf „+ Option hinzufügen“ dieser Frage
  useEffect(() => {
    if (!wartetAufFokus) return;
    fokussiere(() => optionKnopf.current);
    fokusErledigt();
  }, [wartetAufFokus, fokusErledigt]);

  // LB-52: Eine Frage zeigt genau ihre eigene Farbe (keine Streifen, keine Farbe der Folgefragen)
  const colors = farbeVon(data.colorIndex);

  const handleAddOption = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      addOption(id);
    },
    [id, addOption],
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      selectNode(id);
      // LB-13: „+ Folgefrage“ öffnet die Leiste mit dem Cursor im leeren Feld „Frage“
      if (platzhalter && !gewaehlt) fordereFokus(id);
    },
    [id, selectNode, fordereFokus, platzhalter, gewaehlt],
  );

  // LB-51: Rechtsklick färbt nicht mehr; das Kontextmenü des Browsers bleibt aus
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handles = (
    <>
      <Handle
        type="target"
        position={Position.Left}
        aria-hidden="true"
        className={platzhalter && !gewaehlt ? '!opacity-0' : '!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700'}
      />
      <Handle
        type="source"
        position={Position.Right}
        aria-hidden="true"
        className={platzhalter && !gewaehlt ? '!opacity-0' : '!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700'}
      />
    </>
  );

  // LB-12: Platzhalter „+ Folgefrage“, 160 × 40 px (Handy 44 px hoch), gestrichelt, ohne Farbe
  if (platzhalter && !gewaehlt) {
    return (
      <div
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        data-platzhalter="true"
        className="flex h-10 w-[160px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-dashed border-[#6b6b6b] bg-transparent text-[13px] font-semibold text-aw-grau hover:border-neutral-400 hover:text-aw-text max-md:h-11"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('baum.platzhalter')}
        {handles}
      </div>
    );
  }

  const leer = !data.question?.trim();
  const mitHinweis = viewMode === 'simple' && !!data.remark?.trim();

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
      {/* Eingang (bei der Wurzel versteckt) */}
      {!isRoot && (
        <Handle
          type="target"
          position={Position.Left}
          aria-hidden="true"
          className="!w-3 !h-3 !bg-neutral-300 !border-2 !border-neutral-700"
        />
      )}

      {/* Kopf: Frage */}
      <div className={`
        px-3 py-2 rounded-t-xl border-b border-neutral-700/50
        ${isRoot ? colors.headerRoot : colors.headerChild}
      `}>
        <div className="flex items-start gap-2">
          {/* LB-60: Das „?“ gibt es nur in „Kurz“; in „Normal“ und „Alles“ steht die Bemerkung in der Karte */}
          {mitHinweis && <HinweisKnopf name={t('baum.bemerkung.zeigen')} text={data.remark} />}
          <p
            className={`text-sm leading-snug break-words ${
              leer ? 'italic font-normal text-aw-grau' : 'font-semibold text-neutral-100'
            }`}
          >
            {leer ? t('baum.frage.ohne') : data.question}
          </p>
        </div>
      </div>

      {/* Body: Bemerkung in „Normal“ und „Alles“ */}
      {viewMode !== 'simple' && data.remark && (
        <div className="px-3 py-2 space-y-1.5">
          <div className="flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border bg-neutral-700/20 border-neutral-700/30">
            <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-neutral-400" />
            <span className="text-neutral-300 break-words leading-relaxed">{data.remark}</span>
          </div>
        </div>
      )}

      {/* LB-1: „+ Option hinzufügen“, immer sichtbar, volle Kartenbreite, 36 px (Handy 44 px) */}
      <button
        ref={optionKnopf}
        type="button"
        onClick={handleAddOption}
        className="lb-optionknopf nodrag nopan aw-fokus flex h-9 w-full items-center justify-center gap-1.5 rounded-b-xl border-t border-aw-linie text-[13px] font-semibold text-[#d4d4d4] hover:bg-white/5 max-md:h-11"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('baum.option.neu')}
      </button>

      {/* Ausgang */}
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
