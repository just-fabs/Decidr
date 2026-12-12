import { describe, it, expect, beforeEach } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { validateFileSchema } from '@/utils/fileIO';
import { istErststart, istPlatzhalter } from '@/utils/baum';
import { startFrageId, wirksameFrageId } from '@/utils/auswertung';
import datei from '@/utils/__fixtures__/main-datei.decidr.json';

const s = () => useDecisionStore.getState();
const istPh = (id: string) => istPlatzhalter(s().nodes.find((n) => n.id === id)!, s().nodes, s().edges);

beforeEach(() => {
  s().newTree();
  s().schliesseAuswertung();
});

describe('Option hinzufügen (LB-3, LB-4, LB-9, LB-10, LB-18 a)', () => {
  it('legt genau eine Option mit leerem Namen und einen Platzhalter an, in der Form von Fall a', () => {
    const wurzel = s().nodes[0].id;
    const { edgeId, nodeId } = s().addOption(wurzel);
    expect(s().edges).toHaveLength(1);
    expect(s().nodes).toHaveLength(2);
    const kante = s().edges[0];
    expect(kante).toMatchObject({ id: edgeId, source: wurzel, target: nodeId, type: 'decision' });
    expect(kante.data).toEqual({ label: '', reasoning: '', pros: [], cons: [] });
    const ziel = s().nodes.find((n) => n.id === nodeId)!;
    expect(ziel.data).toEqual({ question: '', remark: '' });
    expect(ziel.data).not.toHaveProperty('colorIndex');
    expect(istPh(nodeId)).toBe(true);
  });

  it('wählt die neue Option, öffnet damit die Leiste und verlangt den Fokus im Namen', () => {
    const wurzel = s().nodes[0].id;
    const { edgeId } = s().addOption(wurzel);
    expect(s().selectedEdgeId).toBe(edgeId);
    expect(s().selectedNodeId).toBeNull();
    expect(s().fokus).toEqual({ id: edgeId, ziel: 'feld' });
    expect(s().zeigeOption).toBe(edgeId);
    expect(s().optionAngelegtVon).toEqual({ edgeId, frageId: wurzel });
  });

  it('die neue Option steht hinter den bisherigen Optionen dieser Frage; es gibt keine Obergrenze', () => {
    const wurzel = s().nodes[0].id;
    const ids = Array.from({ length: 12 }, () => s().addOption(wurzel).edgeId);
    expect(s().edges.map((e) => e.id)).toEqual(ids);
    expect(s().edges.every((e) => e.source === wurzel)).toBe(true);
  });

  it('auch an einer Folgefrage lassen sich beliebig viele Optionen anlegen', () => {
    const wurzel = s().nodes[0].id;
    const { nodeId } = s().addOption(wurzel);
    s().updateNode(nodeId, { question: 'Und dann?' });
    s().addOption(nodeId);
    s().addOption(nodeId);
    expect(s().edges.filter((e) => e.source === nodeId)).toHaveLength(2);
  });

  it('bei offener Auswertung wird die Frage zur ausgewerteten (LB-9)', () => {
    const wurzel = s().nodes[0].id;
    const { nodeId } = s().addOption(wurzel);
    s().updateNode(nodeId, { question: 'Folge' });
    s().oeffneAuswertung();
    s().addOption(nodeId);
    expect(s().auswertungFrageId).toBe(nodeId);
  });

  it('bei geschlossener Auswertung bleibt auswertungFrageId, wie es war', () => {
    s().addOption(s().nodes[0].id);
    expect(s().auswertungFrageId).toBeNull();
  });
});

describe('Folgefrage auf Wunsch (LB-13, LB-14, LB-20, LB-21)', () => {
  it('Klick auf „+ Folgefrage“ ändert die ausgewertete Frage nicht, wählt aber den Platzhalter', () => {
    const wurzel = s().nodes[0].id;
    const { nodeId } = s().addOption(wurzel);
    s().oeffneAuswertung();
    expect(s().auswertungFrageId).toBe(wurzel);
    s().selectNode(nodeId);
    expect(s().selectedNodeId).toBe(nodeId);
    expect(s().auswertungFrageId).toBe(wurzel);
  });

  it('eine echte Frage wird wie vorher ausgewertet (AW-10)', () => {
    const wurzel = s().nodes[0].id;
    const { nodeId } = s().addOption(wurzel);
    s().updateNode(nodeId, { question: 'Echt' });
    s().oeffneAuswertung();
    s().selectNode(nodeId);
    expect(s().auswertungFrageId).toBe(nodeId);
  });

  it('beim Öffnen der Auswertung wird ein gewählter Platzhalter nicht ausgewertet (LB-20)', () => {
    const wurzel = s().nodes[0].id;
    const { nodeId } = s().addOption(wurzel);
    expect(
      startFrageId({
        nodes: s().nodes,
        edges: s().edges,
        selectedNodeId: nodeId,
        selectedEdgeId: null,
        letzteFrageId: null,
      }),
    ).toBe(wurzel);
  });

  it('die Option mit Platzhalter ist eine vollwertige Option der Auswertung (LB-20)', () => {
    const wurzel = s().nodes[0].id;
    s().addOption(wurzel);
    expect(s().edges.filter((e) => e.source === wurzel)).toHaveLength(1);
  });
});

describe('Option löschen (LB-22)', () => {
  it('löscht Option, Ziel und alles dahinter, lässt die anderen Optionen in Ruhe', () => {
    const wurzel = s().nodes[0].id;
    const a = s().addOption(wurzel);
    const b = s().addOption(wurzel);
    s().updateNode(a.nodeId, { question: 'A' });
    const c = s().addOption(a.nodeId);
    s().selectEdge(a.edgeId);
    s().deleteOption(a.edgeId);
    expect(s().edges.map((e) => e.id)).toEqual([b.edgeId]);
    expect(s().nodes.map((n) => n.id).sort()).toEqual([wurzel, b.nodeId].sort());
    expect(s().nodes.some((n) => n.id === c.nodeId)).toBe(false);
    expect(s().selectedEdgeId).toBeNull();
    expect(s().selectedNodeId).toBeNull();
  });

  it('setzt die ausgewertete Frage zurück, wenn sie dahinter lag (AW-13, LB-77)', () => {
    const wurzel = s().nodes[0].id;
    const a = s().addOption(wurzel);
    s().updateNode(a.nodeId, { question: 'A' });
    s().addOption(a.nodeId);
    s().oeffneAuswertung();
    s().setAuswertungFrage(a.nodeId);
    s().deleteOption(a.edgeId);
    expect(s().auswertungFrageId).toBeNull();
    expect(wirksameFrageId(s().nodes, s().edges, s().auswertungFrageId)).toBe(wurzel);
  });

  it('eine unbekannte Option tut nichts', () => {
    const wurzel = s().nodes[0].id;
    s().addOption(wurzel);
    s().deleteOption('gibt-es-nicht');
    expect(s().edges).toHaveLength(1);
  });
});

describe('Frage löschen (LB-23, LB-24)', () => {
  it('die Frage bleibt als Platzhalter, die Option davor bleibt, alles dahinter ist weg', () => {
    const wurzel = s().nodes[0].id;
    const a = s().addOption(wurzel);
    s().updateNode(a.nodeId, { question: 'Welche Adresse?', remark: 'wichtig', colorIndex: 2 });
    const hinten = s().addOption(a.nodeId);
    s().updateNode(hinten.nodeId, { question: 'Noch eine' });
    s().addOption(hinten.nodeId);
    const position = { x: 12, y: 34 };
    s().setNodes(s().nodes.map((n) => (n.id === a.nodeId ? { ...n, position } : n)));
    s().selectNode(a.nodeId);

    s().deleteQuestion(a.nodeId);

    expect(s().edges.map((e) => e.id)).toEqual([a.edgeId]);
    expect(s().nodes).toHaveLength(2);
    const knoten = s().nodes.find((n) => n.id === a.nodeId)!;
    expect(knoten.data).toEqual({ question: '', remark: '' });
    expect(knoten.data).not.toHaveProperty('colorIndex');
    expect(knoten.position).toEqual(position);
    expect(istPh(a.nodeId)).toBe(true);
    expect(s().selectedNodeId).toBeNull();
    expect(s().selectedEdgeId).toBeNull();
  });

  it('die Wurzel lässt sich nicht löschen', () => {
    const wurzel = s().nodes[0].id;
    s().updateNode(wurzel, { question: 'Wo?' });
    s().addOption(wurzel);
    s().deleteQuestion(wurzel);
    expect(s().nodes).toHaveLength(2);
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo?');
  });

  it('war die ausgewertete Frage die gelöschte (jetzt Platzhalter) oder dahinter, gilt die Wurzel', () => {
    const wurzel = s().nodes[0].id;
    const a = s().addOption(wurzel);
    s().updateNode(a.nodeId, { question: 'A' });
    s().addOption(a.nodeId);
    s().oeffneAuswertung();
    s().setAuswertungFrage(a.nodeId);
    s().deleteQuestion(a.nodeId);
    expect(s().auswertungFrageId).toBeNull();
  });
});

describe('Erster Start (LB-62 bis LB-66)', () => {
  it('neue Bäume beginnen mit leerer Wurzel und dem Titel „Neue Entscheidung“ (LB-66)', () => {
    expect(s().nodes).toHaveLength(1);
    expect(s().nodes[0].data).toEqual({ question: '', remark: '' });
    expect(s().title).toBe('Neue Entscheidung');
    expect(istErststart(s().nodes, s().edges)).toBe(true);
  });

  it('leerer Text legt nichts an', () => {
    expect(s().legeFrageAn('')).toBe(false);
    expect(s().legeFrageAn('   ')).toBe(false);
    expect(s().nodes[0].data.question).toBe('');
    expect(s().fokus).toBeNull();
  });

  it('der Text wird zur Wurzelfrage, ersetzt den Titel „Neue Entscheidung“ und verlangt den Fokus auf „+ Option hinzufügen“', () => {
    const wurzel = s().nodes[0].id;
    const vorher = s().einpassen;
    expect(s().legeFrageAn('  Welches Auto kaufe ich?  ')).toBe(true);
    expect(s().nodes[0].data.question).toBe('Welches Auto kaufe ich?');
    expect(s().title).toBe('Welches Auto kaufe ich?');
    expect(s().fokus).toEqual({ id: wurzel, ziel: 'optionKnopf' });
    expect(s().einpassen).toBe(vorher + 1);
    expect(istErststart(s().nodes, s().edges)).toBe(false);
  });

  it('ein eigener Titel bleibt', () => {
    s().setTitle('Mein Titel');
    s().legeFrageAn('Auto?');
    expect(s().title).toBe('Mein Titel');
  });

  it('Neu und Laden verlangen, den Baum ganz zu zeigen (L4); Anlegen einer Option tut es nicht', () => {
    const e0 = s().einpassen;
    s().newTree();
    expect(s().einpassen).toBe(e0 + 1);
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    expect(s().einpassen).toBe(e0 + 2);
    s().addOption(s().nodes[0].id);
    expect(s().einpassen).toBe(e0 + 2);
  });
});

describe('Reiter (LB-78)', () => {
  it('Wechsel zum Reiter „Auswertung“ schließt Blatt und Auswahl, auch wenn die Auswertung schon offen ist', () => {
    const wurzel = s().nodes[0].id;
    s().addOption(wurzel);
    s().oeffneAuswertung();
    s().waehleReiter('baum');
    s().selectNode(wurzel);
    expect(s().selectedNodeId).toBe(wurzel);
    s().waehleReiter('auswertung');
    expect(s().selectedNodeId).toBeNull();
    expect(s().selectedEdgeId).toBeNull();
    expect(s().reiter).toBe('auswertung');
  });
});

describe('Dateiformat unverändert (Abschnitt M, LB-90 bis LB-93)', () => {
  it('Optionen ohne Folgefrage werden mit denselben Feldern gespeichert wie auf main; nichts Neues in der Datei', () => {
    const wurzel = s().nodes[0].id;
    s().legeFrageAn('Wo?');
    s().addOption(wurzel);
    s().addOption(wurzel);
    s().selectEdge(s().edges[0].id);
    const gespeichert = JSON.parse(JSON.stringify(s().toFileSchema()));
    expect(Object.keys(gespeichert).sort()).toEqual(Object.keys(datei).sort());
    expect(gespeichert.version).toBe(1);
    const felderMain = Object.keys(datei.edges[0]).sort();
    for (const e of gespeichert.edges) {
      expect(Object.keys(e).sort()).toEqual(felderMain);
      expect(Object.keys(e.data).sort()).toEqual(['cons', 'label', 'pros', 'reasoning']);
    }
    for (const n of gespeichert.nodes) {
      expect(Object.keys(n.data).sort()).toEqual(['question', 'remark']);
      expect(n.data.question === '' || n.data.question === 'Wo?').toBe(true);
    }
    const text = JSON.stringify(gespeichert);
    expect(text).not.toMatch(/platzhalter|fokus|einpassen|erststart|zeigeOption|optionAngelegtVon|blatt/i);
    // und die Datei besteht dieselbe Prüfung wie jede Datei von main
    expect(() => validateFileSchema(gespeichert)).not.toThrow();
  });

  it('eine Datei von main mit „Neue Frage“ lädt unverändert; „Neue Frage“ ohne Bemerkung und Optionen ist ein Platzhalter (LB-18 b, LB-92)', () => {
    const vorher = JSON.parse(JSON.stringify(datei));
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    const gespeichert = JSON.parse(JSON.stringify(s().toFileSchema()));
    expect(gespeichert.nodes).toEqual(vorher.nodes);
    expect(gespeichert.edges).toEqual(vorher.edges);
    const neue = s().nodes.filter((n) => n.data.question === 'Neue Frage');
    for (const n of neue) {
      const hatOptionen = s().edges.some((e) => e.source === n.id);
      expect(istPh(n.id)).toBe(!hatOptionen && (n.data.remark ?? '').trim() === '');
    }
  });
});
