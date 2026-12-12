import { create } from 'zustand';
import type {
  DecisionStore,
  DecisionNode,
  DecisionEdge,
  ProConItem,
} from '@/types';
import { startFrageId } from '@/utils/auswertung';
import { folgefragenIds, istPlatzhalter, wurzelId } from '@/utils/baum';

function createId(): string {
  return `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// LB-66: Neue Fragen und neue Bäume beginnen leer; „Neue Frage“ gibt es nur noch in alten Dateien
function createEdgeId(): string {
  return `edge_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function createDefaultNode(id: string, question: string = ''): DecisionNode {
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

const initialRootId = createId();

const initialNodes: DecisionNode[] = [
  createDefaultNode(initialRootId),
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

  fokus: null,
  einpassen: 0,
  zeigeOption: null,
  optionAngelegtVon: null,

  setTitle: (title) => set({ title }),

  setViewMode: (viewMode) => set({ viewMode }),

  addNode: (parentNodeId, edgeLabel = '') => {
    const state = get();
    const newId = createId();
    const newNode = createDefaultNode(newId);

    if (parentNodeId === null) {
      set({ nodes: [newNode], edges: [] });
      return newId;
    }

    const newEdge: DecisionEdge = {
      id: createEdgeId(),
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

  // LB-3, LB-4, LB-6: genau eine Option mit leerem Namen, Ziel ist ein neuer Platzhalter.
  // Danach ist die neue Option gewählt, ihr Name bekommt den Fokus. Ist die Auswertung offen,
  // wird die Frage zur ausgewerteten (LB-9).
  addOption: (frageId) => {
    const newId = createId();
    const edgeId = createEdgeId();
    const newEdge: DecisionEdge = {
      id: edgeId,
      source: frageId,
      target: newId,
      type: 'decision',
      data: { label: '', reasoning: '', pros: [], cons: [] },
    };
    set((state) => ({
      nodes: [...state.nodes, createDefaultNode(newId)],
      edges: [...state.edges, newEdge],
      selectedEdgeId: edgeId,
      selectedNodeId: null,
      auswertungFrageId: state.auswertungOffen ? frageId : state.auswertungFrageId,
      fokus: { id: edgeId, ziel: 'feld' },
      zeigeOption: edgeId,
      optionAngelegtVon: { edgeId, frageId },
    }));
    return { edgeId, nodeId: newId };
  },

  // LB-22: Option, ihr Ziel und alles dahinter
  deleteOption: (edgeId) => {
    const state = get();
    const edge = state.edges.find((e) => e.id === edgeId);
    if (!edge) return;
    const weg = new Set<string>([edge.target, ...folgefragenIds(edge.target, state.edges)]);
    set({
      nodes: state.nodes.filter((n) => !weg.has(n.id)),
      edges: state.edges.filter((e) => e.id !== edgeId && !weg.has(e.source) && !weg.has(e.target)),
      selectedNodeId: state.selectedNodeId && weg.has(state.selectedNodeId) ? null : state.selectedNodeId,
      selectedEdgeId: null,
      auswertungFrageId:
        state.auswertungFrageId && weg.has(state.auswertungFrageId) ? null : state.auswertungFrageId,
    });
  },

  // LB-23, LB-24: Frage und alles dahinter. Die Option davor bleibt und bekommt wieder einen Platzhalter:
  // derselbe Knoten mit leerem Text und leerer Bemerkung, ohne Farbe. Die Wurzel lässt sich so nicht löschen.
  deleteQuestion: (nodeId) => {
    const state = get();
    if (nodeId === wurzelId(state.nodes, state.edges)) return;
    if (!state.nodes.some((n) => n.id === nodeId)) return;
    const dahinter = new Set<string>(folgefragenIds(nodeId, state.edges));
    set({
      nodes: state.nodes
        .filter((n) => !dahinter.has(n.id))
        .map((n) => {
          if (n.id !== nodeId) return n;
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { colorIndex, ...rest } = n.data;
          return { ...n, data: { ...rest, question: '', remark: '' } };
        }),
      edges: state.edges.filter((e) => e.source !== nodeId && !dahinter.has(e.source) && !dahinter.has(e.target)),
      selectedNodeId: null,
      selectedEdgeId: null,
      auswertungFrageId:
        state.auswertungFrageId && (dahinter.has(state.auswertungFrageId) || state.auswertungFrageId === nodeId)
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
  // LB-21: Ein Klick auf „+ Folgefrage“ ändert die ausgewertete Frage nicht (ein Platzhalter ist noch keine Frage).
  selectNode: (id) =>
    set((state) => {
      const node = id ? state.nodes.find((n) => n.id === id) : undefined;
      const platzhalter = !!node && istPlatzhalter(node, state.nodes, state.edges);
      return {
        selectedNodeId: id,
        selectedEdgeId: null,
        auswertungFrageId:
          state.auswertungOffen && id && !platzhalter ? id : state.auswertungFrageId,
      };
    }),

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
    // LB-78: Das Blatt gibt es nur im Reiter „Baum“; wer zur Auswertung wechselt, schließt es
    else set(reiter === 'auswertung' ? { reiter, selectedNodeId: null, selectedEdgeId: null } : { reiter });
  },

  passeReiterAn: () =>
    set((state) => ({ reiter: state.auswertungOffen ? 'auswertung' : 'baum' })),

  newTree: () => {
    const rootId = createId();
    set({
      title: 'Neue Entscheidung',
      nodes: [createDefaultNode(rootId)],
      edges: [],
      selectedNodeId: null,
      selectedEdgeId: null,
      auswertungFrageId: null,
      viewMode: 'normal',
      einpassen: get().einpassen + 1,
      fokus: null,
      zeigeOption: null,
      optionAngelegtVon: null,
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
      einpassen: get().einpassen + 1,
      fokus: null,
      zeigeOption: null,
      optionAngelegtVon: null,
    });
  },

  // LB-64: Der Text wird zur Wurzelfrage; lautet der Titel noch „Neue Entscheidung“, wird er durch den
  // Fragetext ersetzt. Danach liegt der Fokus auf „+ Option hinzufügen“ der Wurzel, der Baum wird eingepasst (L4).
  legeFrageAn: (text) => {
    const frage = text.trim();
    const state = get();
    const rootId = wurzelId(state.nodes, state.edges);
    if (frage === '' || !rootId) return false;
    set({
      nodes: state.nodes.map((n) => (n.id === rootId ? { ...n, data: { ...n.data, question: frage } } : n)),
      title: state.title.trim() === 'Neue Entscheidung' ? frage : state.title,
      fokus: { id: rootId, ziel: 'optionKnopf' },
      einpassen: state.einpassen + 1,
    });
    return true;
  },

  fordereFokus: (id, ziel = 'feld') => set({ fokus: { id, ziel } }),
  fokusErledigt: () => set({ fokus: null }),
  sichtErledigt: () => set({ zeigeOption: null }),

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
