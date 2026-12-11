import { describe, it, expect } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { validateFileSchema } from '@/utils/fileIO';
import type { DecisionFileSchema } from '@/types';

describe('Speichern/Laden-Rundlauf', () => {
  it('stellt Titel, Knoten und Kanten nach Speichern und Laden wieder her', () => {
    const s = () => useDecisionStore.getState();

    s().newTree();
    s().setTitle('Umzug nach Köln');
    const rootId = s().nodes[0].id;
    const a = s().addNode(rootId, 'Ja');
    const b = s().addNode(rootId, 'Nein');
    const c = s().addNode(a, 'Vielleicht');
    s().updateNode(rootId, { question: 'Umziehen?', remark: 'Bemerkung', colorIndex: 2 });
    s().updateNode(a, { question: 'Wohin?' });
    const edgeToB = s().edges.find((e) => e.target === b)!;
    s().updateEdge(edgeToB.id, {
      label: 'Lieber nicht',
      reasoning: 'Zu teuer',
      pros: [{ id: 'p1', text: 'Ruhe', weight: 2 }],
      cons: [{ id: 'c1', text: 'Verpasst', weight: 3 }],
      labelOffsetX: 5,
    });

    const before = { title: s().title, nodes: s().nodes, edges: s().edges };
    expect(before.nodes).toHaveLength(4);
    expect(before.edges).toHaveLength(3);

    const json = JSON.stringify(s().toFileSchema());
    const file = validateFileSchema(JSON.parse(json));

    s().newTree();
    expect(s().title).not.toBe('Umzug nach Köln');
    expect(s().nodes.map((n) => n.id)).not.toEqual(before.nodes.map((n) => n.id));

    s().loadTree(file);

    expect(s().title).toBe(before.title);
    expect(s().nodes).toHaveLength(4);
    expect(s().nodes.map((n) => n.id)).toEqual([rootId, a, b, c]);
    expect(s().nodes).toEqual(before.nodes);
    expect(s().edges).toHaveLength(3);
    expect(s().edges.map((e) => [e.source, e.target])).toEqual(
      before.edges.map((e) => [e.source, e.target]),
    );
    expect(s().edges).toEqual(before.edges);
  });

  it('wandelt Pro/Contra als Text beim Laden in eine Liste um und setzt die Auswahl zurück', () => {
    const s = () => useDecisionStore.getState();
    s().newTree();
    const rootId = s().nodes[0].id;
    const a = s().addNode(rootId, 'Ja');
    s().selectNode(rootId);
    expect(s().selectedNodeId).toBe(rootId);

    const file = s().toFileSchema();
    const oldFile = {
      ...file,
      edges: file.edges.map((e) => ({
        ...e,
        data: { ...e.data, pros: 'Text', cons: 'Gegen' },
      })),
    } as unknown as DecisionFileSchema;
    const edgeId = file.edges.find((e) => e.target === a)!.id;

    s().loadTree(validateFileSchema(oldFile));

    const edge = s().edges.find((e) => e.id === edgeId)!;
    expect(edge.data?.pros).toEqual([{ id: expect.any(String), text: 'Text', weight: 1 }]);
    expect(edge.data?.cons).toEqual([{ id: expect.any(String), text: 'Gegen', weight: 1 }]);
    expect(s().selectedNodeId).toBeNull();
    expect(s().selectedEdgeId).toBeNull();
  });
});
