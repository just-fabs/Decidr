import type { Node, Edge } from '@xyflow/react';

export type ViewMode = 'simple' | 'normal' | 'detailed';

export interface ProConItem {
  id: string;
  text: string;
  weight: number; // 1-3
}

export interface DecisionNodeData {
  question: string;
  remark: string;
  colorIndex?: number;
  [key: string]: unknown;
}

export const NODE_COLORS = [
  {
    name: 'Standard',
    bg: 'bg-neutral-800/95',
    headerRoot: 'bg-neutral-500/20',
    headerChild: 'bg-neutral-700/30',
    border: 'border-neutral-600/50',
    swatch: 'bg-neutral-600',
    hex: '#404040',
  },
  {
    name: 'Blau',
    bg: 'bg-blue-900/95',
    headerRoot: 'bg-blue-500/20',
    headerChild: 'bg-blue-700/30',
    border: 'border-blue-600/50',
    swatch: 'bg-blue-500',
    hex: '#1e3a8a',
  },
  {
    name: 'Grün',
    bg: 'bg-emerald-900/95',
    headerRoot: 'bg-emerald-500/20',
    headerChild: 'bg-emerald-700/30',
    border: 'border-emerald-600/50',
    swatch: 'bg-emerald-500',
    hex: '#064e3b',
  },
  {
    name: 'Gelb',
    bg: 'bg-amber-900/90',
    headerRoot: 'bg-amber-500/20',
    headerChild: 'bg-amber-700/30',
    border: 'border-amber-600/50',
    swatch: 'bg-amber-500',
    hex: '#78350f',
  },
] as const;

export const NODE_COLOR_COUNT = NODE_COLORS.length;

export interface DecisionEdgeData {
  label: string;
  reasoning: string;
  pros: ProConItem[];
  cons: ProConItem[];
  labelOffsetX?: number;
  labelOffsetY?: number;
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

export type AuswertungReiter = 'baum' | 'auswertung';

export interface DecisionStore {
  // Data
  title: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
  viewMode: ViewMode;

  // Selection
  selectedNodeId: string | null;
  selectedEdgeId: string | null;

  // Auswertung (nur Anzeige-Zustand, nie in Datei oder Auto-Save: AW-8, AW-59)
  auswertungOffen: boolean;
  /** zuletzt ausgewertete Frage; gibt es sie nicht mehr, gilt die Wurzel (AW-13) */
  auswertungFrageId: string | null;
  /** gewählter Reiter am Handy (AW-42 bis AW-45) */
  reiter: AuswertungReiter;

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

  // Actions - Auswertung
  oeffneAuswertung: () => void;
  schliesseAuswertung: () => void;
  setAuswertungFrage: (id: string) => void;
  waehleReiter: (reiter: AuswertungReiter) => void;
  /** AW-49: Fensterbreite über 768 px gewechselt */
  passeReiterAn: () => void;

  // Actions - File
  newTree: () => void;
  loadTree: (file: DecisionFileSchema) => void;
  toFileSchema: () => DecisionFileSchema;
}
