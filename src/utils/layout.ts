import Dagre from '@dagrejs/dagre';
import type { DecisionEdge, DecisionNode, ViewMode } from '@/types';
import { istPlatzhalter } from '@/utils/baum';

/** LB-12: Der Platzhalter „+ Folgefrage“ ist 160 × 40 px. Alles andere bleibt, wie es war. */
export const PLATZHALTER_MASSE = { width: 160, height: 40 } as const;

export function knotenMasse(
  viewMode: ViewMode,
  data: DecisionNode['data'],
  platzhalter = false,
): { width: number; height: number } {
  if (platzhalter) return { ...PLATZHALTER_MASSE };
  const hasRemark = !!data.remark;

  switch (viewMode) {
    case 'simple':
      return { width: 200, height: 60 };
    case 'normal': {
      let height = 52;
      if (hasRemark) height += 32;
      else height += 20;
      return { width: 260, height };
    }
    case 'detailed': {
      let height = 52;
      if (hasRemark) height += 32;
      else height += 20;
      return { width: 280, height };
    }
  }
}

/** Ordnet den Baum neu an (Dagre, links nach rechts). Gibt neue Fragen mit `position` zurück. */
export function ordneAn(
  nodes: DecisionNode[],
  edges: DecisionEdge[],
  viewMode: ViewMode,
): DecisionNode[] {
  if (nodes.length === 0) return nodes;

  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 120, marginx: 40, marginy: 40 });

  const masse = new Map(
    nodes.map((n) => [n.id, knotenMasse(viewMode, n.data, istPlatzhalter(n, nodes, edges))]),
  );
  nodes.forEach((node) => g.setNode(node.id, { ...masse.get(node.id)! }));
  edges.forEach((edge) => g.setEdge(edge.source, edge.target));

  Dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    const dims = masse.get(node.id)!;
    return {
      ...node,
      position: { x: pos.x - dims.width / 2, y: pos.y - dims.height / 2 },
    };
  });
}
