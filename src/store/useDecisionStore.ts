import { create } from 'zustand';
import type {
  DecisionStore,
  DecisionNode,
  DecisionEdge,
  ProConItem,
} from '@/types';
import { startFrageId } from '@/utils/auswertung';

function createId(): string {
  return `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function createDefaultNode(id: string, question: string = 'Neue Frage'): DecisionNode {
  return {
    id,
    type: 'decision',
    position: { x: 0, y: 0 },
    data: {
      question,
      remark: '',
    },
  };
}

function migrateProCon(value: unknown): ProConItem[] {
  if (Array.isArray(value)) return value as ProConItem[];
  if (typeof value === 'string' && value.trim()) {
    return [{ id: createId(), text: value, weight: 1 }];
  }
  return [];
}

function migrateEdges(edges: DecisionEdge[]): DecisionEdge[] {
  return edges.map((edge) => ({
    ...edge,
    data: {
      ...edge.data!,
      pros: migrateProCon(edge.data?.pros),
      cons: migrateProCon(edge.data?.cons),
    },
  }));
}

function getDescendantIds(nodeId: string, edges: DecisionEdge[]): string[] {
  const children = edges.filter((e) => e.source === nodeId).map((e) => e.target);
  const descendants: string[] = [...children];
  for (const childId of children) {
    descendants.push(...getDescendantIds(childId, edges));
  }
  return descendants;
}

const initialRootId = createId();

const initialNodes: DecisionNode[] = [
  createDefaultNode(initialRootId, 'Was ist die grundlegende Frage?'),
];

const initialEdges: DecisionEdge[] = [];

export const useDecisionStore = create<DecisionStore>((set, get) => ({
  title: 'Neue Entscheidung',
  nodes: initialNodes,
  edges: initialEdges,
  viewMode: 'normal',

  selectedNodeId: null,
  selectedEdgeId: null,

  auswertungOffen: false,
  auswertungFrageId: null,
  reiter: 'baum',

  setTitle: (title) => set({ title }),

  setViewMode: (viewMode) => set({ viewMode }),

  addNode: (parentNodeId, edgeLabel = 'Alternative') => {
    const state = get();
    const newId = createId();
    const newNode = createDefaultNode(newId);

    if (parentNodeId === null) {
      set({ nodes: [newNode], edges: [] });
      return newId;
    }

    const newEdge: DecisionEdge = {
      id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      source: parentNodeId,
      target: newId,
      type: 'decision',
      data: {
        label: edgeLabel,
        reasoning: '',
        pros: [],
        cons: [],
      },
    };

    set({
      nodes: [...state.nodes, newNode],
      edges: [...state.edges, newEdge],
    });

    return newId;
  },

  updateNode: (id, data) => {
    set((state) => ({
      nodes: state.nodes.map((node) =>
        node.id === id
          ? { ...node, data: { ...node.data, ...data } }
          : node
      ),
    }));
  },

  deleteNode: (id) => {
    const state = get();
    const descendantIds = getDescendantIds(id, state.edges);
    const idsToRemove = new Set([id, ...descendantIds]);

    set({
      nodes: state.nodes.filter((n) => !idsToRemove.has(n.id)),
      edges: state.edges.filter(
        (e) => !idsToRemove.has(e.source) && !idsToRemove.has(e.target)
      ),
      selectedNodeId: state.selectedNodeId && idsToRemove.has(state.selectedNodeId)
        ? null
        : state.selectedNodeId,
      selectedEdgeId: null,
      auswertungFrageId:
        state.auswertungFrageId && idsToRemove.has(state.auswertungFrageId)
          ? null
          : state.auswertungFrageId,
    });
  },

  setNodes: (nodes) => set({ nodes }),

  updateEdge: (id, data) => {
    set((state) => ({
      edges: state.edges.map((edge) =>
        edge.id === id
          ? { ...edge, data: { ...edge.data!, ...data } }
          : edge
      ),
    }));
  },

  setEdges: (edges) => set({ edges }),

  // AW-10: Solange die Auswertung offen ist, wertet ein Klick auf eine Frage diese aus,
  // ein Klick auf einen Weg die Frage, von der er ausgeht.
  selectNode: (id) =>
    set((state) => ({
      selectedNodeId: id,
      selectedEdgeId: null,
      auswertungFrageId: state.auswertungOffen && id ? id : state.auswertungFrageId,
    })),

  selectEdge: (id) =>
    set((state) => {
      const edge = id ? state.edges.find((e) => e.id === id) : undefined;
      return {
        selectedEdgeId: id,
        selectedNodeId: null,
        auswertungFrageId:
          state.auswertungOffen && edge ? edge.source : state.auswertungFrageId,
      };
    }),

  clearSelection: () => set({ selectedNodeId: null, selectedEdgeId: null }),

  // AW-6, AW-9: Öffnen hebt die Auswahl auf und wählt die Frage nach fester Reihenfolge
  oeffneAuswertung: () =>
    set((state) => ({
      auswertungOffen: true,
      reiter: 'auswertung',
      auswertungFrageId: startFrageId({
        nodes: state.nodes,
        edges: state.edges,
        selectedNodeId: state.selectedNodeId,
        selectedEdgeId: state.selectedEdgeId,
        letzteFrageId: state.auswertungFrageId,
      }),
      selectedNodeId: null,
      selectedEdgeId: null,
    })),

  schliesseAuswertung: () => set({ auswertungOffen: false, reiter: 'baum' }),

  setAuswertungFrage: (id) => set({ auswertungFrageId: id }),

  // AW-45: Sobald „Auswertung“ einmal gewählt wurde, gilt die Auswertung als offen.
  waehleReiter: (reiter) => {
    if (reiter === 'auswertung' && !get().auswertungOffen) get().oeffneAuswertung();
    else set({ reiter });
  },

  passeReiterAn: () =>
    set((state) => ({ reiter: state.auswertungOffen ? 'auswertung' : 'baum' })),

  newTree: () => {
    const rootId = createId();
    set({
      title: 'Neue Entscheidung',
      nodes: [createDefaultNode(rootId, 'Was ist die grundlegende Frage?')],
      edges: [],
      selectedNodeId: null,
      selectedEdgeId: null,
      auswertungFrageId: null,
      viewMode: 'normal',
    });
  },

  loadTree: (file) => {
    set({
      title: file.title,
      nodes: file.nodes,
      edges: migrateEdges(file.edges),
      selectedNodeId: null,
      selectedEdgeId: null,
      auswertungFrageId: null,
    });
  },

  toFileSchema: () => {
    const state = get();
    return {
      version: 1,
      title: state.title,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      nodes: state.nodes,
      edges: state.edges,
    };
  },
}));
