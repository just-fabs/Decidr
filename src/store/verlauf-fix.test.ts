import { describe, it, expect, beforeEach } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { tr } from '@/i18n';
import { MAX_SCHRITTE, schnappschuss } from '@/utils/verlauf';

/**
 * Fix-Runde nach Review 15 (PR #14):
 * R15-M1 Rückgängig/Wiederholen während eines Ziehens, R15-S1 Mutationen an Verlauf und Store,
 * S3-1 / R15-K5 „Neu“ auf leerem Baum und Doppelklick.
 */
const s = () => useDecisionStore.getState();
const stand = () => JSON.stringify(schnappschuss(s()));
const dateiInhalt = () => {
  const f = s().toFileSchema();
  return JSON.stringify({ version: f.version, title: f.title, nodes: f.nodes, edges: f.edges });
};
const namen = () => s().verlauf.zurueck.map((x) => tr(x.name));
const knoten = (id: string) => s().nodes.find((n) => n.id === id)!;
const kante = (id: string) => s().edges.find((e) => e.id === id)!;

/** Wurzel „Wo hosten?“, Option „Tailnet“ → „Welche Adresse?“ → Option „Caddy“, dazu Option „Netlify“ → Platzhalter */
function baum() {
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  s().setViewMode('normal');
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

const ziehe = (id: string, x: number, y: number) =>
  s().setNodes(s().nodes.map((n) => (n.id === id ? { ...n, position: { x, y }, dragging: true } : n)));

beforeEach(() => {
  s().leereVerlauf();
});

describe('R15-M1: Rückgängig und Wiederholen sind während eines Ziehens gesperrt', () => {
  it('die Schritte aus dem Review: Option löschen → Rückgängig während des Ziehens → Loslassen → Rückgängig: nichts geht verloren', () => {
    const { a, b } = baum();
    const vorLoeschen = dateiInhalt();
    s().deleteOption(a.edgeId);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false);
    const nachLoeschen = stand();

    // 2. Ziehen beginnt, Strg+Z (bzw. der Knopf) mittendrin
    s().beginneZiehen();
    expect(s().zieht).toBe(true);
    ziehe(b.nodeId, 40, 50);
    expect(s().rueckgaengig()).toBe(false);
    expect(s().wiederholen()).toBe(false);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false); // „Tailnet“ bleibt gelöscht, der Stand ist unverändert
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Option gelöscht']);

    // 3. Loslassen: ein Schritt „Verschoben“
    s().beendeZiehen();
    expect(s().zieht).toBe(false);
    expect(namen()).toEqual(['Option gelöscht', 'Verschoben']);
    expect(s().verlauf.vor).toHaveLength(0);

    // 4. Rückgängig nimmt nur das Verschieben zurück, die Option bleibt gelöscht
    expect(s().rueckgaengig()).toBe(true);
    expect(stand()).toBe(nachLoeschen);
    expect(namen()).toEqual(['Option gelöscht']);

    // 5. noch einmal Rückgängig: Option samt Folgefrage und Folge-Option sind wieder da, die Datei ist gleich
    expect(s().rueckgaengig()).toBe(true);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(true);
    expect(s().nodes.some((n) => n.id === a.nodeId)).toBe(true);
    expect(dateiInhalt()).toBe(vorLoeschen);
  });

  it('der Schritt „Verschoben“ nimmt als „davor“ den Stand vom Beginn des Ziehens', () => {
    const { wurzel } = baum();
    s().setTitle('Neuer Titel');
    s().schliesseTextschritt();
    const beginn = stand();
    s().beginneZiehen();
    s().rueckgaengig(); // gesperrt
    ziehe(wurzel, 12, 34);
    s().beendeZiehen();
    expect(namen()).toEqual(['Titel geändert', 'Verschoben']);
    expect(s().rueckgaengig()).toBe(true);
    expect(stand()).toBe(beginn);
    expect(s().title).toBe('Neuer Titel'); // zweite Spielart aus dem Review: der Titel kommt nicht wieder zurück
  });

  it('gesperrt gilt auch für Wiederholen, und danach geht beides wieder', () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    s().rueckgaengig();
    expect(s().verlauf.vor).toHaveLength(1);
    s().beginneZiehen();
    expect(s().wiederholen()).toBe(false);
    expect(s().verlauf.vor).toHaveLength(1);
    s().beendeZiehen(); // nichts bewegt: kein Schritt, Wiederholen bleibt
    expect(s().verlauf.vor).toHaveLength(1);
    expect(s().wiederholen()).toBe(true);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false);
  });

  it('Beschriftung ziehen: derselbe Schutz', () => {
    const { a, b } = baum();
    s().deleteOption(b.edgeId);
    s().beginneZiehen();
    s().updateEdge(a.edgeId, { labelOffsetX: 10, labelOffsetY: -5 });
    expect(s().rueckgaengig()).toBe(false);
    s().beendeZiehen();
    expect(namen()).toEqual(['Option gelöscht', 'Verschoben']);
    s().rueckgaengig();
    expect(kante(a.edgeId).data).not.toHaveProperty('labelOffsetX');
    s().rueckgaengig();
    expect(s().edges.some((e) => e.id === b.edgeId)).toBe(true);
  });

  it('hat sich der Baum seit Beginn des Ziehens auf anderem Weg geändert, wird „Verschoben“ verworfen', () => {
    const { wurzel, a } = baum();
    const vorher = stand();
    s().beginneZiehen();
    ziehe(wurzel, 5, 5);
    s().updateNode(a.nodeId, { question: 'Welche Adresse genau?' }); // Eingabe mitten im Ziehen
    s().beendeZiehen();
    expect(namen()).toEqual(['Frage geändert']);
    s().rueckgaengig();
    expect(knoten(a.nodeId).data.question).toBe('Welche Adresse?');
    expect(s().zieht).toBe(false);
    // die Position ist Sache von React Flow; der Inhalt stimmt mit dem Stand davor überein
    expect(JSON.parse(stand()).nodes.map((n: { data: unknown }) => n.data)).toEqual(
      JSON.parse(vorher).nodes.map((n: { data: unknown }) => n.data),
    );
  });

  it('Löschen mitten im Ziehen (z. B. Entf) verwirft „Verschoben“ ebenfalls', () => {
    const { wurzel, b } = baum();
    s().beginneZiehen();
    ziehe(wurzel, 5, 5);
    s().deleteOption(b.edgeId);
    s().beendeZiehen();
    expect(namen()).toEqual(['Option gelöscht']);
    s().rueckgaengig();
    expect(s().edges.some((e) => e.id === b.edgeId)).toBe(true);
  });

  it('ein offenes Textfeld ist mit dem Beginn des Ziehens abgeschlossen', () => {
    const { wurzel } = baum();
    s().updateNode(wurzel, { question: 'Wo hosten wir?' });
    expect(s().verlauf.offen).not.toBeNull();
    s().beginneZiehen();
    expect(s().verlauf.offen).toBeNull();
    ziehe(wurzel, 7, 7);
    s().beendeZiehen();
    expect(namen()).toEqual(['Frage geändert', 'Verschoben']);
    s().rueckgaengig();
    expect(knoten(wurzel).data.question).toBe('Wo hosten wir?');
    s().rueckgaengig();
    expect(knoten(wurzel).data.question).toBe('Wo hosten?');
  });

  it('leereVerlauf beendet ein hängengebliebenes Ziehen', () => {
    baum();
    s().beginneZiehen();
    expect(s().zieht).toBe(true);
    s().leereVerlauf();
    expect(s().zieht).toBe(false);
  });
});

describe('weitere „Schritt wird später abgeschlossen“-Wege (Tippen, Titel, Argument) mit Rückgängig dazwischen', () => {
  it('Tippen → Rückgängig → weiter tippen: ein neuer Schritt, der Stand davor bleibt erreichbar', () => {
    const { wurzel } = baum();
    s().updateNode(wurzel, { question: 'Wo hosten?!' });
    expect(s().rueckgaengig()).toBe(true);
    s().updateNode(wurzel, { question: 'Wo hosten??' });
    expect(namen()).toEqual(['Frage geändert']);
    s().rueckgaengig();
    expect(knoten(wurzel).data.question).toBe('Wo hosten?');
  });

  it('Titel → Rückgängig → Wiederholen → Rückgängig bleibt stimmig', () => {
    baum();
    s().setTitle('A');
    s().rueckgaengig();
    expect(s().title).toBe('Neue Entscheidung');
    s().wiederholen();
    expect(s().title).toBe('A');
    s().rueckgaengig();
    expect(s().title).toBe('Neue Entscheidung');
  });
});

describe('R15-S1: Verlauf und Store (Mutationen V4, S3, S4, S5, S6, S11, S12)', () => {
  it('V4: Tippen nach Rückgängig leert „Wiederholen“; Wiederholen überschreibt das Getippte nie', () => {
    const { wurzel } = baum();
    s().updateNode(wurzel, { question: 'Alt' });
    s().schliesseTextschritt();
    s().rueckgaengig();
    expect(s().verlauf.vor).toHaveLength(1);
    s().updateNode(wurzel, { question: 'Neu getippt' });
    expect(s().verlauf.vor).toHaveLength(0);
    expect(s().wiederholen()).toBe(false);
    expect(knoten(wurzel).data.question).toBe('Neu getippt');
  });

  it('V4: auch der Titel leert „Wiederholen“', () => {
    baum();
    s().setTitle('Erst');
    s().schliesseTextschritt();
    s().rueckgaengig();
    s().setTitle('Dann');
    expect(s().wiederholen()).toBe(false);
    expect(s().title).toBe('Dann');
  });

  it('S3 (LB-77): Wiederholen auf einen Stand ohne die ausgewertete Frage setzt die Wurzel ein', () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    s().rueckgaengig();
    s().oeffneAuswertung();
    s().setAuswertungFrage(a.nodeId);
    expect(s().auswertungFrageId).toBe(a.nodeId);
    s().wiederholen(); // „Welche Adresse?“ gibt es im Stand danach nicht mehr
    expect(s().auswertungFrageId).toBeNull();
  });

  it('S3 (LB-77): Rückgängig lässt eine noch vorhandene ausgewertete Frage stehen', () => {
    const { wurzel, a } = baum();
    s().deleteOption(a.edgeId);
    s().oeffneAuswertung();
    s().setAuswertungFrage(wurzel);
    s().rueckgaengig();
    expect(s().auswertungFrageId).toBe(wurzel);
  });

  it('S11 (LB-30): das Ziehen schließt die Meldung', () => {
    const { wurzel, a } = baum();
    s().deleteOption(a.edgeId);
    expect(s().meldung).not.toBeNull();
    s().beginneZiehen();
    ziehe(wurzel, 3, 3);
    s().beendeZiehen();
    expect(s().meldung).toBeNull();
  });

  it('S11: ein Ziehen ohne Bewegung lässt die Meldung stehen', () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    s().beginneZiehen();
    s().beendeZiehen();
    expect(s().meldung).not.toBeNull();
  });

  it('S12 (LB-30): Tippen schließt die Meldung; derselbe Text lässt sie stehen', () => {
    const { wurzel, a } = baum();
    s().deleteOption(a.edgeId);
    s().updateNode(wurzel, { question: 'Wo hosten?' }); // gleicher Text: keine Änderung
    expect(s().meldung).not.toBeNull();
    s().setTitle('Anderer Titel');
    expect(s().meldung).toBeNull();
  });

  it('S12: Tippen in ein Feld der Frage schließt die Meldung', () => {
    const { wurzel, b } = baum();
    s().deleteOption(b.edgeId);
    s().updateNode(wurzel, { question: 'Wo hosten wir?' });
    expect(s().meldung).toBeNull();
  });

  it('S4/S5: Rückgängig eines Schritts aus einer anderen Darstellung ordnet neu an; Wiederholen auch', () => {
    const { wurzel } = baum();
    s().setViewMode('simple');
    s().addOption(wurzel);
    s().setViewMode('normal');
    const vorher = s().neuAnordnen;
    s().rueckgaengig();
    expect(s().neuAnordnen).toBe(vorher + 1);
    s().wiederholen();
    expect(s().neuAnordnen).toBe(vorher + 2);
  });

  it('S5: ein Schritt in derselben Darstellung ordnet nicht neu an', () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    const vorher = s().neuAnordnen;
    s().rueckgaengig();
    s().wiederholen();
    expect(s().neuAnordnen).toBe(vorher);
  });

  it('S5: die Darstellung ändert den Verlauf nicht (kein Schritt), setViewMode auf dieselbe Darstellung auch nicht', () => {
    baum();
    s().setViewMode('simple');
    s().setViewMode('simple');
    expect(s().verlauf.zurueck).toHaveLength(0);
    expect(s().verlauf.epoche).toBe(1);
  });

  it('S6: „Neu“ aus einer anderen Darstellung: Rückgängig ordnet den alten Baum neu an', () => {
    baum();
    s().setViewMode('detailed');
    const vorher = s().neuAnordnen;
    s().neuBeginnen();
    expect(s().viewMode).toBe('normal');
    s().rueckgaengig();
    expect(s().neuAnordnen).toBe(vorher + 1);
  });

  it('Verlauf: höchstens 50 Schritte, nur im Speicher', () => {
    const { wurzel } = baum();
    for (let i = 0; i < MAX_SCHRITTE + 5; i++) s().faerbe(wurzel, i % 2 === 0 ? 1 : 2);
    expect(s().verlauf.zurueck.length).toBe(MAX_SCHRITTE);
    expect(JSON.stringify(s().toFileSchema())).not.toContain('zurueck');
  });
});

describe('S3-1 / R15-K5: „Neu“ auf leerem Baum und Doppelklick', () => {
  it('„Neu“ auf einem leeren neuen Baum bucht keinen Schritt und zeigt keine Meldung', () => {
    s().newTree();
    s().leereVerlauf();
    const davor = s().nodes[0].id;
    const ansage = s().ansage;
    s().neuBeginnen();
    s().neuBeginnen();
    s().neuBeginnen();
    expect(s().verlauf.zurueck).toHaveLength(0);
    expect(s().meldung).toBeNull();
    expect(s().nodes[0].id).toBe(davor);
    expect(s().ansage).toEqual(ansage);
  });

  it('Doppelklick auf „Neu“ (zweimal hintereinander) ergibt genau einen Schritt; Rückgängig bringt den alten Baum zurück', () => {
    const { a } = baum();
    const alt = dateiInhalt();
    s().neuBeginnen();
    s().neuBeginnen();
    expect(namen()).toEqual(['Neu begonnen']);
    expect(tr(s().meldung!.msg)).toBe('Neuer Baum begonnen.');
    expect(s().rueckgaengig()).toBe(true);
    expect(dateiInhalt()).toBe(alt);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(true);
  });

  it('ein leerer Baum mit geändertem Titel zählt nicht als „leer“: „Neu“ bucht einen Schritt', () => {
    s().newTree();
    s().leereVerlauf();
    s().setTitle('Mein Titel');
    s().schliesseTextschritt();
    s().neuBeginnen();
    expect(namen()).toEqual(['Titel geändert', 'Neu begonnen']);
    expect(s().title).toBe('Neue Entscheidung');
  });

  it('eine Wurzel mit Farbe oder Bemerkung zählt nicht als „leer“', () => {
    s().newTree();
    s().leereVerlauf();
    s().updateNode(s().nodes[0].id, { remark: 'x' });
    s().schliesseTextschritt();
    s().neuBeginnen();
    expect(namen()).toContain('Neu begonnen');
  });
});
