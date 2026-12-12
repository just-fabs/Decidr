import { describe, it, expect } from 'vitest';
import type { DecisionEdge, DecisionNode } from '@/types';
import { NODE_COLORS } from '@/types';
import {
  ARIA_LABELS,
  anzeigeEdges,
  anzeigeNodes,
  GEWICHT_STUFEN,
  bezugFrage,
  bezugOption,
  eigenerWertText,
  faerbeMitFolgefragen,
  folgefragenIds,
  frageAriaLabel,
  gewichtName,
  kuerze,
  loeschFrage,
  optionAriaLabel,
  wertungZeile,
} from './woerter';

const node = (id: string, question = '', colorIndex?: number): DecisionNode => ({
  id,
  type: 'decision',
  position: { x: 0, y: 0 },
  data: { question, remark: '', ...(colorIndex === undefined ? {} : { colorIndex }) },
});
const edge = (
  id: string,
  source: string,
  target: string,
  label = '',
  pros: number[] = [],
  cons: number[] = [],
): DecisionEdge => ({
  id,
  source,
  target,
  type: 'decision',
  data: {
    label,
    reasoning: '',
    pros: pros.map((w, i) => ({ id: `p${id}${i}`, text: '', weight: w })),
    cons: cons.map((w, i) => ({ id: `c${id}${i}`, text: '', weight: w })),
  },
});

// Wurzel r → a (→ c) und b
const nodes = [node('r', 'Wo?'), node('a', 'Welche Adresse?'), node('b'), node('c', 'Noch tiefer?')];
const edges = [edge('e1', 'r', 'a', 'Tailnet', [3, 2], [1]), edge('e2', 'r', 'b'), edge('e3', 'a', 'c', 'Caddy')];

describe('Gewicht leicht / mittel / stark (LB-34, LB-34a, LB-93)', () => {
  it('ordnet 1, 2, 3 den Wörtern zu', () => {
    expect(GEWICHT_STUFEN.map((s) => [s.wert, s.name])).toEqual([
      [1, 'leicht'],
      [2, 'mittel'],
      [3, 'stark'],
    ]);
    expect(gewichtName(1)).toBe('leicht');
    expect(gewichtName(2)).toBe('mittel');
    expect(gewichtName(3)).toBe('stark');
  });

  it('kennt andere Werte nicht: kein Feld gewählt, „eigener Wert“', () => {
    for (const w of [0, 4, 2.5, undefined, null, '2']) expect(gewichtName(w)).toBeNull();
    expect(eigenerWertText(4)).toBe('eigener Wert 4');
    expect(eigenerWertText(2.5)).toBe('eigener Wert 2,5');
    expect(eigenerWertText(undefined)).toBe('eigener Wert fehlt');
    expect(eigenerWertText(2)).toBeNull();
  });
});

describe('kuerze', () => {
  it('lässt kurze Texte stehen und kürzt lange auf 40 Zeichen mit „…“', () => {
    expect(kuerze('  kurz ')).toBe('kurz');
    const lang = 'a'.repeat(60);
    expect(kuerze(lang)).toBe(`${'a'.repeat(40)}…`);
    expect(kuerze('b'.repeat(40))).toBe('b'.repeat(40));
  });
});

describe('folgefragenIds', () => {
  it('liefert alle Fragen dahinter, nicht die Frage selbst', () => {
    expect(folgefragenIds('r', edges).sort()).toEqual(['a', 'b', 'c']);
    expect(folgefragenIds('a', edges)).toEqual(['c']);
    expect(folgefragenIds('c', edges)).toEqual([]);
  });

  it('bleibt bei einem Kreis endlich', () => {
    const kreis = [edge('x', 'a', 'b'), edge('y', 'b', 'a')];
    expect(folgefragenIds('a', kreis).sort()).toEqual(['b']);
  });
});

describe('Löschtext des Browser-Dialogs (Zuschnitt Schritt 1)', () => {
  it('mit Folgefragen: „… und alles dahinter löschen?“', () => {
    expect(loeschFrage(nodes[1], edges)).toBe('Frage „Welche Adresse?“ und alles dahinter löschen?');
  });
  it('ohne Folgefragen: „… löschen?“', () => {
    expect(loeschFrage(nodes[3], edges)).toBe('Frage „Noch tiefer?“ löschen?');
  });
  it('ohne Text: „Frage ohne Text“, ohne Anführungszeichen', () => {
    expect(loeschFrage(nodes[2], edges)).toBe('Frage ohne Text löschen?');
  });
  it('kürzt lange Texte', () => {
    const lang = node('z', 'x'.repeat(50));
    expect(loeschFrage(lang, [])).toBe(`Frage „${'x'.repeat(40)}…“ löschen?`);
  });
  it('enthält keines der abgelösten Wörter', () => {
    for (const n of nodes) expect(loeschFrage(n, edges)).not.toMatch(/Knoten|Kind|Kante/);
  });
});

describe('Bezug in der Leiste (LB-68)', () => {
  it('Option: „zur Frage „…““', () => {
    expect(bezugOption(edges[0], nodes)).toBe('zur Frage „Wo?“');
    expect(bezugOption(edge('q', 'b', 'x'), nodes)).toBe('zur Frage ohne Text');
    expect(bezugOption(edge('q', 'fehlt', 'x'), nodes)).toBeNull();
  });
  it('Folgefrage: „nach der Option „…““; Wurzel: nichts', () => {
    expect(bezugFrage(nodes[1], edges)).toBe('nach der Option „Tailnet“');
    expect(bezugFrage(nodes[2], edges)).toBe('nach der Option ohne Namen');
    expect(bezugFrage(nodes[0], edges)).toBeNull();
  });
});

describe('Wertung dieser Option (LB-34c)', () => {
  it('rechnet wie die Auswertung: dafür 5, dagegen 1 → +4', () => {
    expect(wertungZeile(edges[0])).toEqual({
      haupt: 'Wertung dieser Option: +4',
      neben: '(dafür 5, dagegen 1)',
    });
  });
  it('negativ und null', () => {
    expect(wertungZeile(edge('n', 'r', 'a', '', [1], [3]))?.haupt).toBe('Wertung dieser Option: -2');
    expect(wertungZeile(edge('n', 'r', 'a', '', [2], [2]))?.haupt).toBe('Wertung dieser Option: 0');
  });
  it('ohne Argumente: null (dann steht der Hinweis)', () => {
    expect(wertungZeile(edges[1])).toBeNull();
  });
});

describe('Namen für Vorlese-Programme (LB-83)', () => {
  it('Frage: „Frage: {Text}, {n} Optionen“', () => {
    expect(frageAriaLabel(nodes[0], edges)).toBe('Frage: Wo?, 2 Optionen');
    expect(frageAriaLabel(nodes[1], edges)).toBe('Frage: Welche Adresse?, 1 Option');
    expect(frageAriaLabel(nodes[2], edges)).toBe('Frage: Frage ohne Text, 0 Optionen');
  });
  it('Option: „Option: {Name}, Wertung {Wertung}“ bzw. „noch nicht bewertet“', () => {
    expect(optionAriaLabel(edges[0])).toBe('Option: Tailnet, Wertung +4');
    expect(optionAriaLabel(edges[1])).toBe('Option: Option ohne Namen, noch nicht bewertet');
  });
  it('React-Flow-Beschriftungen sind deutsch und ohne die englischen Standardwörter', () => {
    const texte = Object.values(ARIA_LABELS).map((v) =>
      typeof v === 'function' ? (v as (a: object) => string)({ direction: 'left', x: 1, y: 2 }) : v,
    );
    expect(texte.length).toBe(11);
    for (const t of texte) {
      expect(t).not.toMatch(/Zoom|Fit View|Mini Map|Press enter|Control Panel|Handle|node|edge/i);
    }
    expect(ARIA_LABELS['controls.zoomIn.ariaLabel']).toBe('Vergrößern');
    expect(ARIA_LABELS['controls.zoomOut.ariaLabel']).toBe('Verkleinern');
    expect(ARIA_LABELS['controls.fitView.ariaLabel']).toBe('Ganzen Baum zeigen');
    expect(ARIA_LABELS['controls.ariaLabel']).toBe('Ansicht steuern');
    expect(ARIA_LABELS['minimap.ariaLabel']).toBe('Übersicht');
    expect(ARIA_LABELS['edge.a11yDescription.default']).toBe('Enter wählt die Option aus.');
    expect(ARIA_LABELS['node.a11yDescription.default']).toBe('Enter wählt die Frage aus.');
  });
});

describe('Farbe der Frage und alles dahinter (LB-50)', () => {
  it('färbt die Frage und alle Folgefragen, nichts davor oder daneben', () => {
    const neu = faerbeMitFolgefragen(nodes, edges, 'a', 2);
    expect(neu.map((n) => n.data.colorIndex)).toEqual([undefined, 2, undefined, 2]);
    // Eingabe bleibt unverändert
    expect(nodes.every((n) => n.data.colorIndex === undefined)).toBe(true);
  });
});

describe('Farben (LB-53, F1 = A)', () => {
  it('Index 0 bis 3: Grau, Hellgrau, Grün, Gelb mit den Werten der Spec', () => {
    expect(NODE_COLORS.map((c) => c.name)).toEqual(['Grau', 'Hellgrau', 'Grün', 'Gelb']);
    expect(NODE_COLORS.map((c) => [c.feld, c.flaeche, c.linie])).toEqual([
      ['#737373', '#262626', '#737373'],
      ['#a3a3a3', '#3a3a3a', '#a3a3a3'],
      ['#10b981', '#064e3b', '#10b981'],
      ['#f59e0b', '#78350f', '#f59e0b'],
    ]);
  });
  it('kein Blau, kein Lila in den Klassen', () => {
    const alles = JSON.stringify(NODE_COLORS);
    expect(alles).not.toMatch(/blue|indigo|violet|purple|sky|cyan/i);
  });
});

describe('Anzeige-Kopien für React Flow (LB-48, LB-83)', () => {
  const nodes = [node('a', 'Wo?'), node('b', ''), node('c', '')];
  const edges = [edge('e1', 'a', 'b', 'Tailnet'), edge('e2', 'b', 'c', 'Weiter')];

  it('Fragen: deutscher Name und Rolle „Frage“, Original unverändert', () => {
    const kopie = anzeigeNodes(nodes, edges);
    expect(kopie[0].ariaLabel).toBe('Frage: Wo?, 1 Option');
    expect(kopie[1].ariaLabel).toBe('Frage: Frage ohne Text, 1 Option');
    // LB-83: Platzhalter „Folgefrage nach {Name} anlegen“
    expect(kopie[2].ariaLabel).toBe('Folgefrage nach Weiter anlegen');
    expect(kopie[0].domAttributes).toEqual({ 'aria-roledescription': 'Frage' });
    expect(kopie[1].domAttributes).toEqual({ 'aria-roledescription': 'Frage' });
    // R10-K5: „+ Folgefrage“ ist noch keine Frage und wird nicht als „Frage“ vorgelesen
    expect(kopie[2].domAttributes).toEqual({ 'aria-roledescription': 'Knopf' });
    expect(nodes[0]).not.toHaveProperty('ariaLabel');
    expect(nodes[0]).not.toHaveProperty('domAttributes');
  });

  it('Markierung kommt aus der Auswahl im Store (R10-S1): genau die gewählte Frage bzw. Option', () => {
    expect(anzeigeNodes(nodes, edges, 'b').map((k) => k.selected)).toEqual([false, true, false]);
    expect(anzeigeNodes(nodes, edges).map((k) => k.selected)).toEqual([false, false, false]);
    expect(anzeigeEdges(edges, 'e2').map((k) => k.selected)).toEqual([false, true]);
    expect(anzeigeEdges(edges).map((k) => k.selected)).toEqual([false, false]);
    // eine alte Markierung im Original zählt nicht
    const alt = nodes.map((n) => ({ ...n, selected: true }));
    expect(anzeigeNodes(alt, edges, null).map((k) => k.selected)).toEqual([false, false, false]);
  });

  it('Optionen: deutscher Name und Rolle „Option“, Original unverändert', () => {
    const kopie = anzeigeEdges(edges);
    expect(kopie[0].ariaLabel).toBe('Option: Tailnet, noch nicht bewertet');
    expect(kopie[0].domAttributes).toEqual({ 'aria-roledescription': 'Option' });
    expect(edges[0]).not.toHaveProperty('ariaLabel');
    expect(edges[0]).not.toHaveProperty('domAttributes');
  });
});
