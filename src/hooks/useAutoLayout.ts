import { useCallback } from 'react';
import Dagre from '@dagrejs/dagre';
import type { DecisionNode, DecisionEdge, ViewMode } from '@/types';

function getNodeDimensions(viewMode: ViewMode, data: DecisionNode['data']): { width: number; height: number } {
  const hasRemark = !!data.remark;
  const hasPros = !!data.pros;
  const hasCons = !!data.cons;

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
      if (hasPros) height += 32;
      if (hasCons) height += 32;
      if (!hasRemark && !hasPros && !hasCons) height += 20;
      return { width: 280, height };
    }
  }
}

export function useAutoLayout() {
  const getLayoutedElements = useCallback(
    (nodes: DecisionNode[], edges: DecisionEdge[], viewMode: ViewMode) => {
      if (nodes.length === 0) return { nodes, edges };

      const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));

      g.setGraph({
        rankdir: 'LR',
        nodesep: 60,
        ranksep: 120,
        marginx: 40,
        marginy: 40,
      });

      nodes.forEach((node) => {
        const dims = getNodeDimensions(viewMode, node.data);
        g.setNode(node.id, { width: dims.width, height: dims.height });
      });

      edges.forEach((edge) => {
        g.setEdge(edge.source, edge.target);
      });

      Dagre.layout(g);

      const layoutedNodes = nodes.map((node) => {
        const pos = g.node(node.id);
        const dims = getNodeDimensions(viewMode, node.data);
        return {
          ...node,
          position: {
            x: pos.x - dims.width / 2,
            y: pos.y - dims.height / 2,
          },
        };
      });

      return { nodes: layoutedNodes, edges };
    },
    []
  );

  return { getLayoutedElements };
}
