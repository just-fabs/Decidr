import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  useReactFlow,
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
import type { DecisionNode, DecisionEdge, DecisionNodeData } from '@/types';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import { ARIA_LABELS, frageAriaLabel, optionAriaLabel } from '@/utils/woerter';

// Unten bleibt Platz für die Übersichtskarte (150 px + Rand), damit sie nach „Einpassen“ keine Frage verdeckt.
const FIT_OPTIONS = { padding: { top: 0.2, left: 0.2, right: 0.2, bottom: '180px' } } as const;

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

  const { getLayoutedElements } = useAutoLayout();
  const { fitView } = useReactFlow();

  // Track the "structural identity" of the tree to trigger re-layout only when structure changes
  const nodeIds = nodes.map((n) => n.id).join(',');
  const edgeIds = edges.map((e) => e.id).join(',');
  const prevStructureRef = useRef({ nodeIds: '', edgeIds: '', viewMode });
  const isLayoutingRef = useRef(false);

  useEffect(() => {
    const prev = prevStructureRef.current;
    const structureChanged =
      nodeIds !== prev.nodeIds ||
      edgeIds !== prev.edgeIds ||
      viewMode !== prev.viewMode;

    if (structureChanged && !isLayoutingRef.current) {
      prevStructureRef.current = { nodeIds, edgeIds, viewMode };
      isLayoutingRef.current = true;

      const { nodes: layoutedNodes } = getLayoutedElements(nodes, edges, viewMode);
      setNodes(layoutedNodes);

      requestAnimationFrame(() => {
        fitView({ ...FIT_OPTIONS, duration: 300 });
        isLayoutingRef.current = false;
      });
    }
  }, [nodeIds, edgeIds, viewMode, getLayoutedElements, fitView, nodes, edges, setNodes]);

  const onNodesChange: OnNodesChange<DecisionNode> = useCallback(
    (changes) => {
      const updated = applyNodeChanges(changes, nodes);
      setNodes(updated);
    },
    [nodes, setNodes]
  );

  const onEdgesChange: OnEdgesChange<DecisionEdge> = useCallback(
    (changes) => {
      const updated = applyEdgeChanges(changes, edges);
      setEdges(updated);
    },
    [edges, setEdges]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: DecisionNode) => {
      selectNode(node.id);
    },
    [selectNode]
  );

  const onEdgeClick = useCallback(
    (_: React.MouseEvent, edge: DecisionEdge) => {
      selectEdge(edge.id);
    },
    [selectEdge]
  );

  // LB-83: Namen für Vorlese-Programme; nur für die Anzeige, nie gespeichert
  const nodesMitName = useMemo(
    () => nodes.map((n) => ({ ...n, ariaLabel: frageAriaLabel(n, edges) })),
    [nodes, edges],
  );
  const edgesMitName = useMemo(
    () => edges.map((e) => ({ ...e, ariaLabel: optionAriaLabel(e) })),
    [edges],
  );

  return (
    <div className="absolute inset-0">
      <ReactFlow
        nodes={nodesMitName}
        edges={edgesMitName}
        ariaLabelConfig={ARIA_LABELS}
        // Verbinden per Ziehen ist nirgends angeschlossen (kein onConnect); die Anschlusspunkte sind nur Anker
        nodesConnectable={false}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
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
        <MiniMap
          nodeColor={(node) => {
            const data = node.data as DecisionNodeData;
            return NODE_COLORS[(data.colorIndex ?? 0) % NODE_COLOR_COUNT].feld;
          }}
          maskColor="rgba(0,0,0,0.5)"
          style={{ backgroundColor: '#171717' }}
          position="bottom-right"
        />
      </ReactFlow>
    </div>
  );
}
