import { describe, it, expect, beforeEach } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { tr } from '@/i18n';
import { validateFileSchema } from '@/utils/fileIO';
import { SCHRITT, schnappschuss } from '@/utils/verlauf';
import datei from '@/utils/__fixtures__/main-datei.decidr.json';

/**
 * Rückgängig und Wiederholen am Store (LB-35 bis LB-42, LB-46, LB-47, LB-86): Tabelle LB-35 Zeile für Zeile.
 * Je Schritt-Art: genau ein Eintrag, richtiger Name, Rückgängig stellt genau den Stand davor her,
 * Wiederholen den danach. „Stand“ heißt hier: was in der Datei steht (Titel, Fragen, Optionen).
 */
const s = () => useDecisionStore.getState();
/** Der Stand, wie ihn der Verlauf kennt */
const stand = () => JSON.stringify(schnappschuss(s()));
/** Der Inhalt der Datei ohne Zeitstempel */
const dateiInhalt = () => {
  const f = s().toFileSchema();
  return JSON.stringify({ version: f.version, title: f.title, nodes: f.nodes, edges: f.edges });
};
const namen = () => s().verlauf.zurueck.map((x) => tr(x.name));

/** Wurzel „Wo hosten?“, Option „Tailnet“ → „Welche Adresse?“ → Option „Caddy“, dazu Option „Netlify“ (Platzhalter) */
function baum() {
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: 'Wo hosten?' });
  const a = s().addOption(wurzel);
  s().updateEdge(a.edgeId, { label: 'Tailnet' });
  s().updateNode(a.nodeId, { question: 'Welche Adresse?' });
  const c = s().addOption(a.nodeId);
  s().updateEdge(c.edgeId, { label: 'Caddy' });
  const b = s().addOption(wurzel);
  s().updateEdge(b.edgeId, { label: 'Netlify' });
  s().clearSelection();
  s().leereVerlauf();
  return { wurzel, a, b, c };
}

/** Führt `tu` aus und prüft Zeile für Zeile, was LB-35 und LB-38 verlangen */
function pruefeSchritt(name: string, tu: () => void) {
  const davor = stand();
  tu();
  s().schliesseTextschritt();
  const danach = stand();
  expect(danach).not.toBe(davor);
  expect(namen()).toEqual([name]);
  expect(s().verlauf.vor).toHaveLength(0);

  expect(s().rueckgaengig()).toBe(true);
  expect(stand()).toBe(davor);
  expect(namen()).toEqual([]);
  expect(s().verlauf.vor.map((x) => tr(x.name))).toEqual([name]);
  expect(tr(s().ansage.msg!)).toBe(`Rückgängig: ${name}`);

  expect(s().wiederholen()).toBe(true);
  expect(stand()).toBe(danach);
  expect(namen()).toEqual([name]);
  expect(tr(s().ansage.msg!)).toBe(`Wiederholen: ${name}`);
}

beforeEach(() => {
  baum();
});

describe('LB-35: jede Art von Schritt (Tabelle, Zeile für Zeile)', () => {
  it('Option anlegen (Option und Platzhalter zusammen) → „Option angelegt“', () => {
    const { wurzel } = baum();
    pruefeSchritt('Option angelegt', () => void s().addOption(wurzel));
    expect(s().edges).toHaveLength(4);
    expect(s().nodes).toHaveLength(5);
  });

  it('Option löschen (mit allem dahinter) → „Option gelöscht“', () => {
    const { a } = baum();
    pruefeSchritt('Option gelöscht', () => s().deleteOption(a.edgeId));
  });

  it('Frage löschen (mit allem dahinter) → „Frage gelöscht“', () => {
    const { a } = baum();
    pruefeSchritt('Frage gelöscht', () => s().deleteQuestion(a.nodeId));
  });

  it('Text: Titel → „Titel geändert“ (viele Tastendrücke, ein Schritt)', () => {
    pruefeSchritt('Titel geändert', () => {
      s().setTitle('H');
      s().setTitle('Ho');
      s().setTitle('Hos');
    });
  });

  it('Text: Frage → „Frage geändert“', () => {
    const { wurzel } = baum();
    pruefeSchritt('Frage geändert', () => {
      s().updateNode(wurzel, { question: 'Wo' });
      s().updateNode(wurzel, { question: 'Wo ho' });
    });
  });

  it('Text: Bemerkung → „Bemerkung geändert“', () => {
    const { wurzel } = baum();
    pruefeSchritt('Bemerkung geändert', () => {
      s().updateNode(wurzel, { remark: 'a' });
      s().updateNode(wurzel, { remark: 'ab' });
    });
  });

  it('Text: Name der Option → „Name geändert“', () => {
    const { a } = baum();
    pruefeSchritt('Name geändert', () => {
      s().updateEdge(a.edgeId, { label: 'Tailnet 2' });
      s().updateEdge(a.edgeId, { label: 'Tailnet 22' });
    });
  });

  it('Text: Begründung → „Begründung geändert“', () => {
    const { a } = baum();
    pruefeSchritt('Begründung geändert', () => {
      s().updateEdge(a.edgeId, { reasoning: 'w' });
      s().updateEdge(a.edgeId, { reasoning: 'wi' });
    });
  });

  it('Text: Argument → „Argument geändert“', () => {
    const { a } = baum();
    s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: '', weight: 1 }] }, { name: SCHRITT.argumentAngelegt });
    s().leereVerlauf();
    const text = (t: string) =>
      s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: t, weight: 1 }] }, { name: SCHRITT.argumentGeaendert, feld: 'pros:p1' });
    pruefeSchritt('Argument geändert', () => {
      text('s');
      text('so');
      text('sonnig');
    });
  });

  it('Argument anlegen → „Argument angelegt“', () => {
    const { a } = baum();
    pruefeSchritt('Argument angelegt', () =>
      s().updateEdge(a.edgeId, { cons: [{ id: 'c1', text: '', weight: 1 }] }, { name: SCHRITT.argumentAngelegt }),
    );
  });

  it('Argument entfernen → „Argument entfernt“', () => {
    const { a } = baum();
    s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: 'x', weight: 2 }] }, { name: SCHRITT.argumentAngelegt });
    s().leereVerlauf();
    pruefeSchritt('Argument entfernt', () =>
      s().updateEdge(a.edgeId, { pros: [] }, { name: SCHRITT.argumentEntfernt }),
    );
  });

  it('Gewicht ändern (ein Klick) → „Gewicht geändert“', () => {
    const { a } = baum();
    s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: 'x', weight: 1 }] }, { name: SCHRITT.argumentAngelegt });
    s().leereVerlauf();
    pruefeSchritt('Gewicht geändert', () =>
      s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: 'x', weight: 3 }] }, { name: SCHRITT.gewichtGeaendert }),
    );
  });

  it('Farbe ändern (die Frage und alles dahinter zusammen) → „Farbe geändert“, ein Schritt', () => {
    const { a, c } = baum();
    pruefeSchritt('Farbe geändert', () => s().faerbe(a.nodeId, 2));
    expect(s().nodes.find((n) => n.id === a.nodeId)!.data.colorIndex).toBe(2);
    // die Farbe der Folgefrage gehört zum selben Schritt
    expect(s().nodes.find((n) => n.id === c.nodeId)!.data.colorIndex).toBe(2);
  });

  it('Frage mit der Maus verschieben (ein Ziehen) → „Verschoben“, auch mit vielen Zwischenständen', () => {
    const { wurzel } = baum();
    pruefeSchritt('Verschoben', () => {
      s().beginneZiehen();
      for (let i = 1; i <= 20; i++) {
        s().setNodes(s().nodes.map((n) => (n.id === wurzel ? { ...n, position: { x: i * 3, y: i }, dragging: true } : n)));
      }
      s().beendeZiehen();
    });
    expect(s().nodes.find((n) => n.id === wurzel)!.position).toEqual({ x: 60, y: 20 });
  });

  it('Beschriftung verschieben (ein Ziehen) → „Verschoben“; Versatz kommt mit zurück', () => {
    const { a } = baum();
    pruefeSchritt('Verschoben', () => {
      s().beginneZiehen();
      for (let i = 1; i <= 10; i++) s().updateEdge(a.edgeId, { labelOffsetX: i, labelOffsetY: -i });
      s().beendeZiehen();
    });
    expect(s().edges.find((e) => e.id === a.edgeId)!.data).toMatchObject({ labelOffsetX: 10, labelOffsetY: -10 });
    s().rueckgaengig();
    expect(s().edges.find((e) => e.id === a.edgeId)!.data).not.toHaveProperty('labelOffsetX');
  });

  it('Erster Start: Frage anlegen (Text und Titel zusammen) → „Frage angelegt“', () => {
    s().newTree();
    s().leereVerlauf();
    pruefeSchritt('Frage angelegt', () => void s().legeFrageAn('Welches Auto kaufe ich?'));
    expect(s().title).toBe('Welches Auto kaufe ich?');
    s().rueckgaengig();
    expect(s().title).toBe('Neue Entscheidung');
    expect(s().nodes[0].data.question).toBe('');
  });

  it('Datei laden → „Datei geladen“', () => {
    const file = validateFileSchema(JSON.parse(JSON.stringify(datei)));
    pruefeSchritt('Datei geladen', () => s().ladeDatei(file));
  });

  it('Neu → „Neu begonnen“', () => {
    pruefeSchritt('Neu begonnen', () => s().neuBeginnen());
  });
});

describe('LB-36: kein Schritt', () => {
  it('Auswahl, Leiste, Auswertung, Reiter, Darstellung, ausgewertete Frage, Speichern, „+ Folgefrage“ ohne Eingabe, Neu-Anordnen', () => {
    const { wurzel, a, b } = baum();
    s().selectNode(wurzel);
    s().selectEdge(a.edgeId);
    s().selectNode(b.nodeId); // „+ Folgefrage“ anklicken (LB-13)
    s().fordereFokus(b.nodeId);
    s().clearSelection();
    s().oeffneAuswertung();
    s().waehleReiter('baum');
    s().setAuswertungFrage(wurzel);
    s().setViewMode('simple');
    s().setViewMode('detailed');
    s().setViewMode('normal');
    s().toFileSchema();
    // automatisches Neu-Anordnen und Maße von React Flow: setNodes ohne Ziehen
    s().setNodes(s().nodes.map((n) => ({ ...n, position: { x: 10, y: 20 }, measured: { width: 5, height: 5 } })));
    s().setEdges([...s().edges]);
    s().schliesseAuswertung();
    expect(namen()).toEqual([]);
    expect(s().verlauf.vor).toHaveLength(0);
  });

  it('ein Ziehen ohne Bewegung und ein unverändertes Gewicht oder Farbe sind keine Schritte', () => {
    const { wurzel, a } = baum();
    s().beginneZiehen();
    s().beendeZiehen();
    s().faerbe(wurzel, 0);
    s().faerbe(wurzel, 0);
    s().updateEdge(a.edgeId, { reasoning: '' });
    expect(namen()).toEqual(['Farbe geändert']);
  });

  it('Wiederherstellen aus der Browser-Sicherung (loadTree) ist kein Schritt', () => {
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    expect(namen()).toEqual([]);
  });
});

describe('LB-37: der Verlauf hält die letzten 50 Schritte', () => {
  it('beim 51. fällt der älteste weg; 50 Rückgängig bringen den Stand nach dem ersten Schritt', () => {
    const { wurzel } = baum();
    s().addOption(wurzel); // 1. Schritt
    const nachDemErsten = stand();
    for (let i = 0; i < 50; i++) s().addOption(wurzel);
    expect(s().verlauf.zurueck).toHaveLength(50);
    let n = 0;
    while (s().rueckgaengig()) n++;
    expect(n).toBe(50);
    expect(stand()).toBe(nachDemErsten);
  });
});

describe('LB-38: Rückgängig und Wiederholen', () => {
  it('stellt Titel, Fragen und Optionen mit allen Feldern her, auch position und Versatz der Beschriftung', () => {
    const { wurzel, a } = baum();
    s().updateEdge(a.edgeId, { labelOffsetX: 4, labelOffsetY: 9 });
    s().setNodes(s().nodes.map((n) => (n.id === wurzel ? { ...n, position: { x: 77, y: 88 } } : n)));
    s().setTitle('Mein Titel');
    s().schliesseTextschritt();
    const davor = dateiInhalt();
    s().deleteQuestion(a.nodeId);
    s().deleteOption(s().edges[s().edges.length - 1].id);
    expect(dateiInhalt()).not.toBe(davor);
    s().rueckgaengig();
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(davor);
  });

  it('nach einer neuen Änderung ist Wiederholen leer', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().rueckgaengig();
    expect(s().verlauf.vor).toHaveLength(1);
    s().faerbe(wurzel, 1);
    expect(s().verlauf.vor).toHaveLength(0);
    expect(s().wiederholen()).toBe(false);
  });

  it('bei leerem Verlauf geschieht nichts', () => {
    const davor = stand();
    expect(s().rueckgaengig()).toBe(false);
    expect(s().wiederholen()).toBe(false);
    expect(stand()).toBe(davor);
  });
});

describe('LB-39: Auswahl nach Rückgängig und Wiederholen', () => {
  it('die Leiste bleibt offen, wenn das gewählte Element noch existiert', () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    s().updateEdge(a.edgeId, { label: 'Neu' });
    s().rueckgaengig();
    expect(s().selectedEdgeId).toBe(a.edgeId);
    expect(s().edges.find((e) => e.id === a.edgeId)!.data!.label).toBe('Tailnet');
  });

  it('sonst schließt sie, und nichts ist gewählt', () => {
    const { wurzel } = baum();
    const { edgeId } = s().addOption(wurzel);
    expect(s().selectedEdgeId).toBe(edgeId);
    s().rueckgaengig();
    expect(s().selectedEdgeId).toBeNull();
    expect(s().selectedNodeId).toBeNull();
    // Wiederholen wählt nichts von selbst
    s().wiederholen();
    expect(s().selectedEdgeId).toBeNull();
  });

  it('der Baum wird dabei nicht neu eingepasst (Zoom bleibt) und verlangt keinen Fokus', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    const einpassen = s().einpassen;
    s().rueckgaengig();
    s().wiederholen();
    expect(s().einpassen).toBe(einpassen);
    expect(s().fokus).toBeNull();
  });
});

describe('LB-40: Strg+Z mitten in einer Eingabe', () => {
  it('die laufende Eingabe gilt als abgeschlossener Schritt und wird sofort zurückgenommen', () => {
    const { wurzel } = baum();
    s().updateNode(wurzel, { question: 'Wo ho' });
    s().updateNode(wurzel, { question: 'Wo hos' });
    // das Feld hat den Fokus noch (kein schliesseTextschritt)
    expect(s().verlauf.zurueck).toHaveLength(1);
    s().rueckgaengig();
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hosten?');
    s().wiederholen();
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hos');
  });

  it('auch ein Tastendruck in ein anderes Feld beendet das vorige', () => {
    const { wurzel, a } = baum();
    s().updateNode(wurzel, { question: 'x' });
    s().updateEdge(a.edgeId, { label: 'y' });
    expect(namen()).toEqual(['Frage geändert', 'Name geändert']);
  });

  it('die Auswahl einer anderen Frage beendet das Feld', () => {
    const { wurzel, a } = baum();
    s().updateNode(wurzel, { question: 'x' });
    s().selectEdge(a.edgeId);
    s().updateNode(wurzel, { question: 'xy' });
    expect(namen()).toEqual(['Frage geändert', 'Frage geändert']);
  });
});

describe('LB-42, LB-90: nur im Speicher, Dateiformat unverändert', () => {
  it('die Datei enthält genau die alten Felder, keinen Verlauf und keine Meldung', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().deleteOption(s().edges[s().edges.length - 1].id);
    const f = s().toFileSchema();
    expect(Object.keys(f).sort()).toEqual(['createdAt', 'edges', 'nodes', 'title', 'updatedAt', 'version']);
    expect(JSON.stringify(f)).not.toMatch(/verlauf|zurueck|meldung|ansage/);
  });

  it('dieselbe Datei von main lädt und wird gleich gespeichert, auch nach Schritten und Rückgängig', () => {
    const file = validateFileSchema(JSON.parse(JSON.stringify(datei)));
    s().loadTree(file);
    s().leereVerlauf();
    const wurzel = s().nodes[0].id;
    s().addOption(wurzel);
    s().faerbe(wurzel, 2);
    s().setTitle('anders');
    s().schliesseTextschritt();
    while (s().rueckgaengig());
    const f = s().toFileSchema();
    expect(JSON.parse(JSON.stringify(f.nodes))).toEqual(datei.nodes);
    expect(JSON.parse(JSON.stringify(f.edges))).toEqual(datei.edges);
    expect(f.title).toBe(datei.title);
  });
});

describe('Kein Datenverlust: Neu, Laden, Löschen mit allem dahinter lassen sich zurücknehmen', () => {
  it('„Neu“: Rückgängig bringt den ganzen Baum zurück (Vergleich der gespeicherten Datei)', () => {
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    s().leereVerlauf();
    const vorher = dateiInhalt();
    s().neuBeginnen();
    expect(s().nodes).toHaveLength(1);
    expect(tr(s().meldung!.msg)).toBe('Neuer Baum begonnen.');
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(vorher);
    expect(s().meldung).toBeNull();
  });

  it('„Laden“: Rückgängig bringt den vorigen Baum zurück, Wiederholen die geladene Datei', () => {
    const { wurzel } = baum();
    s().faerbe(wurzel, 3);
    s().leereVerlauf();
    const vorher = dateiInhalt();
    s().ladeDatei(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    const geladen = dateiInhalt();
    expect(geladen).not.toBe(vorher);
    expect(s().meldung).toBeNull(); // LB-47: keine Meldung
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(vorher);
    s().wiederholen();
    expect(dateiInhalt()).toBe(geladen);
  });

  it('Frage mit allem dahinter löschen: Rückgängig bringt alles zurück', () => {
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    s().leereVerlauf();
    const vorher = dateiInhalt();
    const mitFolge = s().nodes.find((n) => n.data.question === 'Welche Adresse?')!;
    s().deleteQuestion(mitFolge.id);
    expect(dateiInhalt()).not.toBe(vorher);
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(vorher);
  });

  it('Option mit allem dahinter löschen: Rückgängig bringt alles zurück', () => {
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    s().leereVerlauf();
    const vorher = dateiInhalt();
    s().deleteOption(s().edges[0].id); // „Tailnet“ samt „Welche Adresse?“ und deren Folgefrage
    expect(s().nodes.length).toBeLessThan(5);
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(vorher);
  });

  it('alles hintereinander: Löschen, Neu, Laden; dann alles zurück und wieder vor', () => {
    s().loadTree(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    s().leereVerlauf();
    const d0 = dateiInhalt();
    s().deleteOption(s().edges[0].id);
    const d1 = dateiInhalt();
    s().neuBeginnen();
    const d2 = dateiInhalt();
    s().ladeDatei(validateFileSchema(JSON.parse(JSON.stringify(datei))));
    const d3 = dateiInhalt();
    expect(d3).toBe(d0);
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(d2);
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(d1);
    s().rueckgaengig();
    expect(dateiInhalt()).toBe(d0);
    s().wiederholen();
    s().wiederholen();
    s().wiederholen();
    expect(dateiInhalt()).toBe(d3);
  });
});

describe('Meldung (LB-27, LB-30, LB-31, LB-46)', () => {
  it('nach „Option löschen“ steht die Meldung mit dem Text aus der Spec, das Ziel für den Fokus ist die Frage davor', () => {
    const { wurzel, b } = baum();
    s().deleteOption(b.edgeId);
    expect(s().meldung).toMatchObject({ art: 'geloescht', ziel: { typ: 'frage', id: wurzel } });
    expect(tr(s().meldung!.msg)).toBe('Option „Netlify“ gelöscht.');
    expect(tr(s().ansage.msg!)).toBe('Option „Netlify“ gelöscht.');
  });

  it('nach „Frage löschen“ ist das Ziel für den Fokus die Option vor der gelöschten Frage', () => {
    const { a } = baum();
    s().deleteQuestion(a.nodeId);
    expect(s().meldung).toMatchObject({ ziel: { typ: 'option', id: a.edgeId } });
    expect(tr(s().meldung!.msg)).toBe('Frage „Welche Adresse?“ gelöscht.');
  });

  it('der nächste Schritt schließt die Meldung sofort; eine neue ersetzt die alte (höchstens eine)', () => {
    const { wurzel, a, b } = baum();
    s().deleteOption(a.edgeId);
    const erste = s().meldung!;
    s().faerbe(wurzel, 1);
    expect(s().meldung).toBeNull();
    s().deleteOption(b.edgeId);
    s().neuBeginnen();
    expect(tr(s().meldung!.msg)).toBe('Neuer Baum begonnen.');
    expect(s().meldung?.nr).toBeGreaterThan(erste.nr);
  });

  it('Rückgängig schließt die Meldung; ohne Änderung bleibt sie', () => {
    const { a, wurzel } = baum();
    s().faerbe(wurzel, 1);
    s().deleteOption(a.edgeId);
    s().rueckgaengig();
    expect(s().meldung).toBeNull();
    s().deleteOption(a.edgeId);
    s().faerbe(wurzel, 1); // dieselbe Farbe: keine Änderung, kein Schritt, die Meldung bleibt
    expect(s().meldung).not.toBeNull();
  });

  it('„Option angelegt“ wird angesagt, gewählt wird weiter wie bisher (LB-86)', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    expect(tr(s().ansage.msg!)).toBe('Option angelegt');
  });

  it('gleiche Ansagen hintereinander zählen als neu', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    const nr = s().ansage.nr;
    s().addOption(wurzel);
    expect(s().ansage.nr).toBeGreaterThan(nr);
  });
});

describe('LB-77: ausgewertete Frage nach Rückgängig', () => {
  it('Gibt es sie nicht mehr, gilt die Wurzel; Wiederherstellen lässt die Wurzel ausgewertet', () => {
    const { a, wurzel } = baum();
    s().oeffneAuswertung();
    s().setAuswertungFrage(a.nodeId);
    s().deleteOption(a.edgeId);
    expect(s().auswertungFrageId).toBeNull();
    s().rueckgaengig();
    expect(s().auswertungFrageId).toBeNull();
    // die Frage ist wieder da, ausgewertet wird die Wurzel (AW-13)
    expect(s().nodes.some((n) => n.id === a.nodeId)).toBe(true);
    expect(wurzel).toBeTruthy();
  });

  it('Rückgängig einer neuen Option entfernt die ausgewertete Frage nicht, wenn sie die Wurzel ist', () => {
    const { wurzel } = baum();
    s().oeffneAuswertung();
    s().addOption(wurzel);
    expect(s().auswertungFrageId).toBe(wurzel);
    s().rueckgaengig();
    expect(s().auswertungFrageId).toBe(wurzel);
  });
});
