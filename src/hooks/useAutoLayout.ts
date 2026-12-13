import { useCallback } from 'react';
import type { DecisionNode, DecisionEdge, ViewMode } from '@/types';
import { ordneAn } from '@/utils/layout';

export function useAutoLayout() {
  const getLayoutedElements = useCallback(
    (nodes: DecisionNode[], edges: DecisionEdge[], viewMode: ViewMode) => ({
      nodes: ordneAn(nodes, edges, viewMode),
      edges,
    }),
    [],
  );

  return { getLayoutedElements };
}
