import type { Node, Edge } from '@xyflow/react';

export type ViewMode = 'simple' | 'normal' | 'detailed';

export interface DecisionNodeData {
  question: string;
  remark: string;
  pros: string;
  cons: string;
  [key: string]: unknown;
}

export interface DecisionEdgeData {
  label: string;
  reasoning: string;
  [key: string]: unknown;
}

export type DecisionNode = Node<DecisionNodeData, 'decision'>;
export type DecisionEdge = Edge<DecisionEdgeData>;

export interface DecisionFileSchema {
  version: 1;
  title: string;
  createdAt: string;
  updatedAt: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
}

export interface DecisionStore {
  // Data
  title: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
  viewMode: ViewMode;

  // Selection
  selectedNodeId: string | null;
  selectedEdgeId: string | null;

  // Actions - Tree
  setTitle: (title: string) => void;
  setViewMode: (mode: ViewMode) => void;

  // Actions - Nodes
  addNode: (parentNodeId: string | null, edgeLabel?: string) => string;
  updateNode: (id: string, data: Partial<DecisionNodeData>) => void;
  deleteNode: (id: string) => void;
  setNodes: (nodes: DecisionNode[]) => void;

  // Actions - Edges
  updateEdge: (id: string, data: Partial<DecisionEdgeData>) => void;
  setEdges: (edges: DecisionEdge[]) => void;

  // Actions - Selection
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  clearSelection: () => void;

  // Actions - File
  newTree: () => void;
  loadTree: (file: DecisionFileSchema) => void;
  toFileSchema: () => DecisionFileSchema;
}
