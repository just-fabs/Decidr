import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { validateFileSchema } from '@/utils/fileIO';
import { autoSave } from '@/utils/localStorage';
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

describe('Auswertung im Store (AW-6, AW-8, AW-9, AW-10, AW-13, AW-45, AW-49)', () => {
  const s = () => useDecisionStore.getState();
  let rootId = '';
  let a = '';
  let b = '';
  let edgeA = '';

  beforeEach(() => {
    s().newTree();
    s().schliesseAuswertung();
    rootId = s().nodes[0].id;
    a = s().addNode(rootId, 'A');
    b = s().addNode(a, 'B');
    // „B“ hat einen Text und ist damit eine echte Frage (LB-11), kein Platzhalter
    s().updateNode(b, { question: 'Frage B' });
    edgeA = s().edges.find((e) => e.target === a)!.id;
  });

  it('startet zu, Reiter Baum', () => {
    expect(s().auswertungOffen).toBe(false);
    expect(s().reiter).toBe('baum');
  });

  it('Öffnen hebt die Auswahl auf und wertet die gewählte Frage aus (AW-6, AW-9)', () => {
    s().selectNode(a);
    s().oeffneAuswertung();
    expect(s().auswertungOffen).toBe(true);
    expect(s().auswertungFrageId).toBe(a);
    expect(s().selectedNodeId).toBeNull();
    expect(s().selectedEdgeId).toBeNull();
  });

  it('gewählter Weg: Frage, von der er ausgeht (AW-9)', () => {
    const edgeB = s().edges.find((e) => e.target === b)!.id;
    s().selectEdge(edgeB);
    s().oeffneAuswertung();
    expect(s().auswertungFrageId).toBe(a);
  });

  it('ohne Auswahl: zuletzt ausgewertete Frage, sonst Wurzel (AW-9)', () => {
    s().oeffneAuswertung();
    expect(s().auswertungFrageId).toBe(rootId);
    s().setAuswertungFrage(a);
    s().schliesseAuswertung();
    s().oeffneAuswertung();
    expect(s().auswertungFrageId).toBe(a);
  });

  it('bei offener Auswertung wertet ein Klick auf Frage/Weg diese Frage aus (AW-10)', () => {
    s().oeffneAuswertung();
    s().selectNode(b);
    expect(s().auswertungFrageId).toBe(b);
    s().selectEdge(edgeA);
    expect(s().auswertungFrageId).toBe(rootId);
  });

  it('bei zu bleibt die gemerkte Frage beim Klick unverändert', () => {
    s().selectNode(b);
    expect(s().auswertungFrageId).toBeNull();
  });

  it('Neu und Laden setzen die Frage zurück, offen bleibt (AW-13)', () => {
    s().oeffneAuswertung();
    s().setAuswertungFrage(a);
    s().loadTree(s().toFileSchema());
    expect(s().auswertungFrageId).toBeNull();
    expect(s().auswertungOffen).toBe(true);
    s().setAuswertungFrage(a);
    s().newTree();
    expect(s().auswertungFrageId).toBeNull();
    expect(s().auswertungOffen).toBe(true);
  });

  it('Löschen der ausgewerteten Frage setzt sie zurück (AW-13)', () => {
    s().oeffneAuswertung();
    s().setAuswertungFrage(a);
    s().deleteOption(s().edges.find((e) => e.target === a)!.id);
    expect(s().auswertungFrageId).toBeNull();
  });

  it('Handy: Reiter „Auswertung“ gilt als offen, Zurück auf „Baum“ lässt sie offen (AW-45)', () => {
    s().waehleReiter('auswertung');
    expect(s().auswertungOffen).toBe(true);
    s().waehleReiter('baum');
    expect(s().reiter).toBe('baum');
    expect(s().auswertungOffen).toBe(true);
  });

  it('Breitenwechsel: offen → Reiter Auswertung, zu → Baum (AW-49)', () => {
    s().oeffneAuswertung();
    s().waehleReiter('baum');
    s().passeReiterAn();
    expect(s().reiter).toBe('auswertung');
    s().schliesseAuswertung();
    s().passeReiterAn();
    expect(s().reiter).toBe('baum');
  });
});

describe('Auswertung wird nicht gespeichert (AW-8, AW-59, E1)', () => {
  const s = () => useDecisionStore.getState();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T10:00:00.000Z'));
    localStorage.clear();
    s().newTree();
    s().schliesseAuswertung();
    const root = s().nodes[0].id;
    const x = s().addNode(root, 'X');
    s().addNode(root, 'Y');
    const ex = s().edges.find((e) => e.target === x)!;
    s().updateEdge(ex.id, { pros: [{ id: 'p', text: 'p', weight: 2 }] });
  });

  afterEach(() => vi.useRealTimers());

  it('Datei und localStorage sind mit offener Auswertung byte-gleich zu ohne', () => {
    autoSave(s().toFileSchema());
    const dateiZu = JSON.stringify(s().toFileSchema());
    const speicherZu = localStorage.getItem('decidr_autosave');

    s().oeffneAuswertung();
    s().setAuswertungFrage(s().nodes[0].id);
    s().waehleReiter('auswertung');
    localStorage.clear();
    autoSave(s().toFileSchema());
    const dateiOffen = JSON.stringify(s().toFileSchema());
    const speicherOffen = localStorage.getItem('decidr_autosave');

    expect(dateiOffen).toBe(dateiZu);
    expect(speicherOffen).toBe(speicherZu);
    expect(Object.keys(s().toFileSchema()).sort()).toEqual(
      ['createdAt', 'edges', 'nodes', 'title', 'updatedAt', 'version'],
    );
    expect(dateiOffen).not.toMatch(/auswertung|reiter/i);
  });

  it('alte Datei mit version 1 lädt unverändert und speichert dieselben Felder', () => {
    const alt: DecisionFileSchema = {
      version: 1,
      title: 'Alt',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      nodes: [
        { id: 'r', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Q', remark: '' } },
        { id: 'k', type: 'decision', position: { x: 5, y: 5 }, data: { question: 'K', remark: '', colorIndex: 1 } },
      ],
      edges: [
        {
          id: 'e',
          source: 'r',
          target: 'k',
          type: 'decision',
          data: { label: 'L', reasoning: '', pros: [{ id: 'p', text: '', weight: 3 }], cons: [], labelOffsetX: 4 },
        },
      ],
    };
    const geladen = validateFileSchema(JSON.parse(JSON.stringify(alt)));
    s().oeffneAuswertung();
    s().loadTree(geladen);
    const neu = s().toFileSchema();
    expect(neu.version).toBe(1);
    expect(neu.title).toBe('Alt');
    expect(neu.nodes).toEqual(alt.nodes);
    expect(neu.edges).toEqual(alt.edges);
  });
});
