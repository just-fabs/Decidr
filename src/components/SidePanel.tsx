import { useId } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { useIstHandy } from '@/hooks/useIstHandy';
import { istPlatzhalter, wurzelId } from '@/utils/baum';
import { bezugFrage, bezugOption } from '@/utils/woerter';
import { useT } from '@/i18n';
import NodeEditor from './NodeEditor';
import EdgeEditor from './EdgeEditor';

/**
 * Leiste „Frage“ / „Option“ am Rechner (LB-67 bis LB-70, LB-84) und dieselbe Leiste als Blatt von unten
 * am Handy (LB-57): gleiche Inhalte, gleiche Reihenfolge. Die Leiste liegt unter der Kopfleiste,
 * nicht mehr bei `top: 0` (C7, L7 belegt). Das Blatt ist nicht modal, der Fokus wird nicht gefangen.
 */
export default function SidePanel() {
  const t = useT();
  const titelId = useId();
  const handy = useIstHandy();
  const selectedNodeId = useDecisionStore((s) => s.selectedNodeId);
  const selectedEdgeId = useDecisionStore((s) => s.selectedEdgeId);
  const clearSelection = useDecisionStore((s) => s.clearSelection);
  const deleteQuestion = useDecisionStore((s) => s.deleteQuestion);
  const deleteOption = useDecisionStore((s) => s.deleteOption);
  const fordereFokus = useDecisionStore((s) => s.fordereFokus);
  const optionAngelegtVon = useDecisionStore((s) => s.optionAngelegtVon);
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);

  const isOpen = selectedNodeId !== null || selectedEdgeId !== null;

  const node = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : undefined;
  const edge = selectedEdgeId ? edges.find((e) => e.id === selectedEdgeId) : undefined;

  // Die Wurzel hat keinen Knopf „Frage löschen“ (LB-24); ein Platzhalter hat nichts zu löschen
  const kannFrageLoeschen =
    !!node && node.id !== wurzelId(nodes, edges) && !istPlatzhalter(node, nodes, edges);

  const bezug = node ? bezugFrage(node, edges) : edge ? bezugOption(edge, nodes) : null;

  // LB-74: Esc schließt die Leiste; der Fokus geht zurück auf die Frage bzw. Option im Baum, bei einer eben
  // angelegten Option auf das „+ Option hinzufügen“, mit dem man sie angelegt hat.
  // Erst fokussieren, dann schließen: Die geschlossene Leiste ist `inert`, ein Fokus darin ginge verloren.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !isOpen) return;
    e.preventDefault();
    if (edge && optionAngelegtVon?.edgeId === edge.id) {
      fordereFokus(optionAngelegtVon.frageId, 'optionKnopf');
    } else {
      const sel = node
        ? `.react-flow__node[data-id="${CSS.escape(node.id)}"]`
        : edge
          ? `.react-flow__edge[data-id="${CSS.escape(edge.id)}"]`
          : null;
      if (sel) document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
    }
    clearSelection();
  };

  // LB-26: Löschen geschieht sofort, ohne Dialog; danach erscheint unten die Meldung mit „Rückgängig“ (LB-27, LB-28)
  const handleDelete = () => {
    if (node && kannFrageLoeschen) deleteQuestion(node.id);
    else if (edge) deleteOption(edge.id);
  };

  const Huelle = handy ? 'section' : 'aside';
  const loeschText = node ? t('leiste.frage.loeschen') : t('leiste.option.loeschen');

  return (
    <Huelle
      aria-labelledby={titelId}
      aria-hidden={!isOpen}
      inert={!isOpen}
      onKeyDown={handleKeyDown}
      {...(handy ? { 'data-blatt': 'true' } : { 'data-leiste': 'true' })}
      className={
        handy
          ? `
        absolute inset-x-0 bottom-0 z-40 flex max-h-[70%] flex-col
        rounded-t-2xl border-t border-aw-reiter bg-aw-flaeche
        shadow-2xl shadow-black/60
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-y-0' : 'translate-y-full pointer-events-none'}
      `
          : `
        absolute top-0 right-0 h-full z-40
        w-80 lg:w-96
        bg-aw-flaeche
        border-l border-neutral-700/50
        shadow-2xl shadow-black/40
        transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'}
        flex flex-col
      `
      }
    >
      {/* Kopf: Überschrift, Bezug, Schließen (Rechner, LB-68) bzw. Fertig (Handy, LB-57) */}
      <div className={`flex items-start justify-between gap-2 border-b border-neutral-700/50 py-2 ${handy ? 'pl-4 pr-4' : 'pl-4 pr-2'}`}>
        <div className="min-w-0 pt-1.5">
          <h2 id={titelId} className="text-lg font-bold leading-6 text-aw-text">
            {node ? t('leiste.frage') : t('leiste.option')}
          </h2>
          {bezug && <p className="break-words text-xs text-aw-grau">{bezug}</p>}
        </div>
        {handy ? (
          <button
            type="button"
            onClick={clearSelection}
            className="aw-fokus h-11 min-w-11 shrink-0 rounded-md border border-lb-rahmen px-4 text-[15px] font-semibold text-aw-text hover:bg-aw-gedrueckt"
          >
            {t('leiste.fertig')}
          </button>
        ) : (
          <button
            type="button"
            onClick={clearSelection}
            aria-label={t('leiste.schliessen')}
            title={t('leiste.schliessen')}
            className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Inhalt */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {selectedNodeId && <NodeEditor nodeId={selectedNodeId} />}
        {selectedEdgeId && <EdgeEditor edgeId={selectedEdgeId} />}
      </div>

      {/* Löschen (LB-22, LB-23, LB-25): volle Breite, 36 px, am Handy 44 px; grau, kein Rot (Löschen ist rückgängig zu machen) */}
      {(kannFrageLoeschen || edge) && (
        <div className="px-4 py-3 border-t border-neutral-700/50">
          <button
            type="button"
            onClick={handleDelete}
            className="
              aw-fokus flex items-center justify-center gap-2 w-full
              min-h-9 px-4 py-0 rounded-md text-sm font-semibold max-md:min-h-11
              text-aw-text bg-transparent border border-lb-rahmen
              hover:bg-aw-gedrueckt
            "
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            {loeschText}
          </button>
        </div>
      )}
    </Huelle>
  );
}
