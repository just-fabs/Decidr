import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  useReactFlow,
  useStore,
  applyNodeChanges,
  applyEdgeChanges,
  type OnNodesChange,
  type OnEdgesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import DecisionNodeComponent from './DecisionNode';
import DecisionEdgeComponent from './DecisionEdge';
import { useDecisionStore } from '@/store/useDecisionStore';
import { useAutoLayout } from '@/hooks/useAutoLayout';
import { useIstHandy } from '@/hooks/useIstHandy';
import type { DecisionNode, DecisionEdge, DecisionNodeData } from '@/types';
import { farbeVon } from '@/types';
import { ariaLabels, anzeigeEdges, anzeigeNodes } from '@/utils/woerter';
import { useSprache } from '@/i18n';
import { istPlatzhalter } from '@/utils/baum';
import { PLATZHALTER_MASSE } from '@/utils/layout';
import { verschiebung, zentrierung, type Rechteck } from '@/utils/ansicht';

// Unten bleibt Platz für die Übersichtskarte (150 px + Rand), damit sie nach „Einpassen“ keine Frage verdeckt.
// maxZoom 1: Ein kleiner Baum wird nicht über Zoom 1 hinaus vergrößert (nach „Frage anlegen“ stünde sonst eine einzelne Frage in doppelter Größe da).
const FIT_OPTIONS = { padding: { top: 0.2, left: 0.2, right: 0.2, bottom: '180px' }, maxZoom: 1 } as const;

/**
 * Unter diesem Zoom ist die Karte am Handy so klein, dass ein Tipp auf den Kartentext vom Browser auf den Knopf
 * „+ Option hinzufügen“ darunter gerückt würde (Touch-Korrektur). Dort gilt der Knopf im Blatt (LB-55a, LB-6).
 */
const ZOOM_TIPPBAR = 0.7;

/** Größe der Beschriftung einer Option im Baum (wie `DecisionEdge`, Darstellung Normal) */
const BESCHRIFTUNG = { w: 140, h: 32 } as const;

const nodeTypes = { decision: DecisionNodeComponent };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const edgeTypes = { decision: DecisionEdgeComponent } as any;

export default function Canvas() {
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);
  const viewMode = useDecisionStore((s) => s.viewMode);
  const setNodes = useDecisionStore((s) => s.setNodes);
  const setEdges = useDecisionStore((s) => s.setEdges);
  const clearSelection = useDecisionStore((s) => s.clearSelection);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const selectEdge = useDecisionStore((s) => s.selectEdge);
  const fordereFokus = useDecisionStore((s) => s.fordereFokus);
  const einpassen = useDecisionStore((s) => s.einpassen);
  const selectedNodeId = useDecisionStore((s) => s.selectedNodeId);
  const selectedEdgeId = useDecisionStore((s) => s.selectedEdgeId);
  const zeigeOption = useDecisionStore((s) => s.zeigeOption);
  const neuAnordnen = useDecisionStore((s) => s.neuAnordnen);
  const beginneZiehen = useDecisionStore((s) => s.beginneZiehen);
  const beendeZiehen = useDecisionStore((s) => s.beendeZiehen);
  const handy = useIstHandy();
  // Bei kleinem Zoom ist „+ Option hinzufügen“ in der Karte am Handy nicht tippbar (siehe index.css, LB-55a)
  const zoomKlein = useStore((st) => st.transform[2] < ZOOM_TIPPBAR);

  const { getLayoutedElements } = useAutoLayout();
  const { fitView, setViewport, getViewport, getInternalNode } = useReactFlow();
  const flaeche = useRef<HTMLDivElement>(null);
  // Läuft gerade eine Bewegung der Ansicht (Einpassen, Verschieben), wird erst danach gerechnet:
  // mitten in der Bewegung wäre der gelesene Zoom ein Zwischenwert
  const bewegung = useRef<Promise<unknown> | null>(null);
  const [nochmal, setNochmal] = useState(0);

  // Merkt sich die „Gestalt“ des Baums: neu anordnen nur, wenn sich Fragen, Optionen, Platzhalter
  // (LB-12: kleinere Größe) oder die Darstellung ändern
  const nodeIds = nodes.map((n) => n.id).join(',');
  const edgeIds = edges.map((e) => e.id).join(',');
  const platzhalterIds = nodes
    .filter((n) => istPlatzhalter(n, nodes, edges))
    .map((n) => n.id)
    .join(',');
  const prevStructureRef = useRef({ nodeIds: '', edgeIds: '', platzhalterIds: '', viewMode, neuAnordnen });
  const isLayoutingRef = useRef(false);
  // L4: ganz zeigen nur beim ersten Zeichnen, beim Laden, bei „Neu“ und beim Verlassen des Erststarts
  const einpassenOffen = useRef(true);
  useEffect(() => {
    einpassenOffen.current = true;
  }, [einpassen]);

  /** Rechteck der Frage im Baum (Weltkoordinaten). */
  const knotenRechteck = useCallback(
    (id: string): Rechteck | null => {
      const st = useDecisionStore.getState();
      const n = st.nodes.find((x) => x.id === id);
      if (!n) return null;
      const gemessen = getInternalNode(id)?.measured;
      const platz = istPlatzhalter(n, st.nodes, st.edges) && st.selectedNodeId !== id;
      const w = gemessen?.width ?? (platz ? PLATZHALTER_MASSE.width : 260);
      const h = gemessen?.height ?? (platz ? PLATZHALTER_MASSE.height : 72);
      return { x: n.position.x, y: n.position.y, w, h };
    },
    [getInternalNode],
  );

  /** Rechteck der Beschriftung einer Option (Mitte zwischen Ausgang und Eingang, plus Versatz). */
  const optionRechteck = useCallback(
    (edgeId: string): Rechteck | null => {
      const e = useDecisionStore.getState().edges.find((x) => x.id === edgeId);
      if (!e) return null;
      const q = knotenRechteck(e.source);
      const z = knotenRechteck(e.target);
      if (!q || !z) return null;
      const mx = (q.x + q.w + z.x) / 2 + (e.data?.labelOffsetX ?? 0);
      const my = (q.y + q.h / 2 + z.y + z.h / 2) / 2 + (e.data?.labelOffsetY ?? 0);
      return { x: mx - BESCHRIFTUNG.w / 2, y: my - BESCHRIFTUNG.h / 2, w: BESCHRIFTUNG.w, h: BESCHRIFTUNG.h };
    },
    [knotenRechteck],
  );

  /** Weltkoordinaten → Bildschirm (relativ zur Fläche) */
  const zuBildschirm = useCallback(
    (r: Rechteck): Rechteck => {
      const { x, y, zoom } = getViewport();
      return { x: r.x * zoom + x, y: r.y * zoom + y, w: r.w * zoom, h: r.h * zoom };
    },
    [getViewport],
  );

  const schiebe = useCallback(
    (dx: number, dy: number) => {
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const { x, y, zoom } = getViewport();
      const lauf = Promise.resolve(setViewport({ x: x + dx, y: y + dy, zoom }, { duration: 250 })).finally(() => {
        if (bewegung.current === lauf) bewegung.current = null;
      });
      bewegung.current = lauf;
    },
    [getViewport, setViewport],
  );

  /**
   * LB-58 (Handy): Beim Öffnen des Blatts steht das gewählte Element mittig im Teil über dem Blatt. Der Zoom bleibt.
   * LB-8 (Rechner): Nach „+ Option hinzufügen“ verschiebt sich die Ansicht nur, wenn die neue Option sonst von der
   * Leiste oder vom Rand verdeckt wäre, und dann so wenig wie nötig. Der Zoom bleibt.
   */
  const richteAus = useCallback(() => {
    const st = useDecisionStore.getState();
    const wrap = flaeche.current;
    if (!wrap) return;
    const box = wrap.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;

    if (bewegung.current) {
      void bewegung.current.then(() => setNochmal((n) => n + 1));
      return;
    }

    if (einpassenOffen.current) {
      einpassenOffen.current = false;
      const lauf = Promise.resolve(fitView({ ...FIT_OPTIONS, duration: 300 })).finally(() => {
        if (bewegung.current === lauf) bewegung.current = null;
      });
      bewegung.current = lauf;
      return;
    }

    const gewaehlt = st.selectedEdgeId ?? st.selectedNodeId;
    if (handy && gewaehlt) {
      const welt = st.selectedEdgeId ? optionRechteck(st.selectedEdgeId) : knotenRechteck(st.selectedNodeId!);
      if (!welt) return;
      const blatt = document.querySelector<HTMLElement>('[data-blatt]');
      const blattHoehe = blatt ? blatt.offsetHeight : 0;
      const sichtbar = { x: 0, y: 0, w: box.width, h: Math.max(0, box.height - blattHoehe) };
      const d = zentrierung(zuBildschirm(welt), sichtbar);
      schiebe(d.dx, d.dy);
      st.sichtErledigt();
      return;
    }

    if (st.zeigeOption) {
      const option = optionRechteck(st.zeigeOption);
      const ziel = st.edges.find((e) => e.id === st.zeigeOption)?.target;
      const folge = ziel ? knotenRechteck(ziel) : null;
      st.sichtErledigt();
      if (!option) return;
      const welt = folge
        ? {
            x: Math.min(option.x, folge.x),
            y: Math.min(option.y, folge.y),
            w: Math.max(option.x + option.w, folge.x + folge.w) - Math.min(option.x, folge.x),
            h: Math.max(option.y + option.h, folge.y + folge.h) - Math.min(option.y, folge.y),
          }
        : option;
      const leiste = document.querySelector<HTMLElement>('[data-leiste]');
      const verdeckt = leiste && !leiste.hasAttribute('inert') ? leiste.offsetWidth : 0;
      const sichtbar = { x: 0, y: 0, w: Math.max(0, box.width - verdeckt), h: box.height };
      const d = verschiebung(zuBildschirm(welt), sichtbar);
      schiebe(d.dx, d.dy);
    }
  }, [fitView, handy, knotenRechteck, optionRechteck, schiebe, zuBildschirm]);

  useEffect(() => {
    const prev = prevStructureRef.current;
    const structureChanged =
      nodeIds !== prev.nodeIds ||
      edgeIds !== prev.edgeIds ||
      platzhalterIds !== prev.platzhalterIds ||
      viewMode !== prev.viewMode ||
      // Rückgängig/Wiederholen hat einen Stand aus einer anderen Darstellung gezeigt: neu anordnen (kein Schritt, LB-36)
      neuAnordnen !== prev.neuAnordnen;

    if (structureChanged && !isLayoutingRef.current) {
      prevStructureRef.current = { nodeIds, edgeIds, platzhalterIds, viewMode, neuAnordnen };
      isLayoutingRef.current = true;

      const { nodes: layoutedNodes } = getLayoutedElements(nodes, edges, viewMode);
      setNodes(layoutedNodes);

      requestAnimationFrame(() => {
        richteAus();
        isLayoutingRef.current = false;
      });
    } else if (einpassenOffen.current && !isLayoutingRef.current) {
      requestAnimationFrame(richteAus);
    }
  }, [nodeIds, edgeIds, platzhalterIds, viewMode, neuAnordnen, getLayoutedElements, nodes, edges, setNodes, richteAus, einpassen]);

  // Auswahl geändert, ohne dass sich die Gestalt des Baums ändert: Ansicht (LB-58) nachführen
  useEffect(() => {
    if (isLayoutingRef.current) return;
    const id = requestAnimationFrame(richteAus);
    return () => cancelAnimationFrame(id);
  }, [selectedNodeId, selectedEdgeId, zeigeOption, richteAus, nochmal]);

  const onNodesChange: OnNodesChange<DecisionNode> = useCallback(
    (changes) => {
      // R10-S1: Die Auswahl liegt allein im Store; `select` von React Flow (z. B. Enter auf einem Knopf in der Karte) zählt nicht
      const updated = applyNodeChanges(
        changes.filter((c) => c.type !== 'select'),
        nodes,
      );
      setNodes(updated);
    },
    [nodes, setNodes],
  );

  const onEdgesChange: OnEdgesChange<DecisionEdge> = useCallback(
    (changes) => {
      const updated = applyEdgeChanges(
        changes.filter((c) => c.type !== 'select'),
        edges,
      );
      setEdges(updated);
    },
    [edges, setEdges],
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: DecisionNode) => {
      selectNode(node.id);
    },
    [selectNode],
  );

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: DecisionEdge) => {
      selectEdge(edge.id);
    },
    [selectEdge],
  );

  // LB-82 (N-7): Enter oder Leertaste auf einer Frage, Option oder „+ Folgefrage“ wirkt wie ein Klick
  // und setzt am Rechner den Fokus in das erste Feld der Leiste. Am Handy bleibt der Fokus, wo er ist
  // (LB-57a), nur bei „+ Folgefrage“ steht der Cursor sofort im Feld (LB-13).
  const onTaste = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target as HTMLElement;
      if (!el.classList) return;
      const id = el.dataset?.id;
      if (!id) return;
      const istKnoten = el.classList.contains('react-flow__node');
      if (!istKnoten && !el.classList.contains('react-flow__edge')) return;
      // S2-1: Der Fokus springt ins Feld der Leiste, noch bevor die Taste fertig ist; ohne dies landet das Enter
      // (oder die Leertaste) als Zeichen im Feld. Darum die Standardwirkung der Taste hier beenden.
      e.preventDefault();
      if (istKnoten) {
        const st = useDecisionStore.getState();
        const node = st.nodes.find((n) => n.id === id);
        const platzhalter = !!node && istPlatzhalter(node, st.nodes, st.edges);
        selectNode(id);
        if (platzhalter || !handy) fordereFokus(id);
      } else {
        selectEdge(id);
        if (!handy) fordereFokus(id);
      }
    },
    [selectNode, selectEdge, fordereFokus, handy],
  );

  // LB-83: Namen für Vorlese-Programme; nur für die Anzeige, nie gespeichert
  // E12: Namen und Rollenwörter in der aktiven Sprache; nach einem Wechsel neu zusammensetzen
  const sprache = useSprache();
  /* eslint-disable react-hooks/exhaustive-deps */
  const nodesMitName = useMemo(() => anzeigeNodes(nodes, edges, selectedNodeId), [nodes, edges, selectedNodeId, sprache]);
  const edgesMitName = useMemo(() => anzeigeEdges(edges, selectedEdgeId), [edges, selectedEdgeId, sprache]);
  const ariaLabelConfig = useMemo(() => ariaLabels(), [sprache]);
  /* eslint-enable react-hooks/exhaustive-deps */

  return (
    <div ref={flaeche} className="absolute inset-0" onKeyDown={onTaste} data-zoom-klein={zoomKlein}>
      <ReactFlow
        nodes={nodesMitName}
        edges={edgesMitName}
        ariaLabelConfig={ariaLabelConfig}
        // Verbinden per Ziehen ist nirgends angeschlossen (kein onConnect); die Anschlusspunkte sind nur Anker
        nodesConnectable={false}
        // L5: Die Taste „Entf“/Rücktaste behandelt die App selbst (LB-32, `useTastenkuerzel`), auf demselben Weg wie die
        // Löschknöpfe und nie in einem Textfeld. Das eigene Löschen von React Flow bliebe an `deleteNode` vorbei.
        deleteKeyCode={null}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        // LB-35: Ein Ziehen einer Frage mit der Maus ist ein Schritt beim Loslassen; die Zwischenstände sind keine
        onNodeDragStart={beginneZiehen}
        onNodeDragStop={beendeZiehen}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultEdgeOptions={{ type: 'decision' }}
        onPaneClick={clearSelection}
        fitView
        fitViewOptions={FIT_OPTIONS}
        minZoom={0.1}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
        className="bg-neutral-925"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#262626"
        />
        <Controls
          showInteractive={false}
          fitViewOptions={FIT_OPTIONS}
          position="bottom-left"
        />
        {/* LB-56: Am Handy verdeckt die Übersichtskarte rund ein Viertel der Fläche; sie bleibt am Rechner */}
        {!handy && (
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as DecisionNodeData;
              return farbeVon(data.colorIndex).feld;
            }}
            maskColor="rgba(0,0,0,0.5)"
            style={{ backgroundColor: '#171717' }}
            position="bottom-right"
          />
        )}
      </ReactFlow>
    </div>
  );
}
