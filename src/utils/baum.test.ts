import { describe, it, expect } from 'vitest';
import type { DecisionEdge, DecisionNode } from '@/types';
import { folgefragenIds, istErststart, istPlatzhalter, wurzelId } from './baum';

const node = (id: string, question: string, extra: Partial<DecisionNode['data']> = {}): DecisionNode => ({
  id,
  type: 'decision',
  position: { x: 0, y: 0 },
  data: { question, remark: '', ...extra },
});
const edge = (id: string, source: string, target: string): DecisionEdge => ({
  id,
  source,
  target,
  type: 'decision',
  data: { label: '', reasoning: '', pros: [], cons: [] },
});

/** Wurzel r mit Option e1 zum Ziel z */
const mitZiel = (ziel: DecisionNode) => ({
  nodes: [node('r', 'Wo?'), ziel],
  edges: [edge('e1', 'r', ziel.id)],
});
const ph = (ziel: DecisionNode) => {
  const { nodes, edges } = mitZiel(ziel);
  return istPlatzhalter(ziel, nodes, edges);
};

describe('istPlatzhalter (LB-11, LB-18)', () => {
  it('a. neue Option ohne Folgefrage: leerer Text, leere Bemerkung → Platzhalter', () => {
    expect(ph(node('z', ''))).toBe(true);
  });
  it('b. alte Datei: Ziel „Neue Frage“, ohne Bemerkung, ohne Optionen → Platzhalter', () => {
    expect(ph(node('z', 'Neue Frage'))).toBe(true);
  });
  it('c. alte Datei: „Neue Frage“ mit Bemerkung → Fragekarte', () => {
    expect(ph(node('z', 'Neue Frage', { remark: 'wichtig' }))).toBe(false);
  });
  it('c. alte Datei: „Neue Frage“ mit Optionen → Fragekarte', () => {
    const z = node('z', 'Neue Frage');
    const nodes = [node('r', 'Wo?'), z, node('y', '')];
    const edges = [edge('e1', 'r', 'z'), edge('e2', 'z', 'y')];
    expect(istPlatzhalter(z, nodes, edges)).toBe(false);
    // …der Enkel ist dagegen ein Platzhalter
    expect(istPlatzhalter(nodes[2], nodes, edges)).toBe(true);
  });
  it('d. leerer Text mit Bemerkung → Fragekarte „Frage ohne Text“', () => {
    expect(ph(node('z', '', { remark: 'x' }))).toBe(false);
  });
  it('d. leerer Text mit Optionen → Fragekarte', () => {
    const z = node('z', '');
    const nodes = [node('r', 'Wo?'), z, node('y', '')];
    const edges = [edge('e1', 'r', 'z'), edge('e2', 'z', 'y')];
    expect(istPlatzhalter(z, nodes, edges)).toBe(false);
  });
  it('e. eigener Text → Fragekarte', () => {
    expect(ph(node('z', 'Welche Adresse?'))).toBe(false);
  });
  it('f. Platzhalter bekommt Text oder Bemerkung → Fragekarte', () => {
    expect(ph(node('z', 'a'))).toBe(false);
    expect(ph(node('z', '', { remark: 'a' }))).toBe(false);
  });
  it('g. echte Frage wieder geleert (Text und Bemerkung leer, keine Optionen) → Platzhalter', () => {
    expect(ph(node('z', '', { remark: '' }))).toBe(true);
  });
  it('h. colorIndex und position spielen keine Rolle', () => {
    const z = node('z', '', { colorIndex: 3 });
    z.position = { x: 500, y: 40 };
    expect(ph(z)).toBe(true);
  });
  it('nur Leerzeichen zählen als leer (trim), „Neue Frage“ muss genau so lauten', () => {
    expect(ph(node('z', '   ', { remark: '  \n ' }))).toBe(true);
    expect(ph(node('z', ' Neue Frage '))).toBe(false);
    expect(ph(node('z', 'neue frage'))).toBe(false);
  });
  it('die Wurzel ist nie ein Platzhalter, auch leer und ohne Option', () => {
    const r = node('r', '');
    expect(istPlatzhalter(r, [r], [])).toBe(false);
  });
  it('eine Frage ohne eingehende Option, die nicht die Wurzel ist, zählt als Platzhalter, wenn sie leer ist', () => {
    const nodes = [node('r', 'Wo?'), node('lose', '')];
    expect(istPlatzhalter(nodes[1], nodes, [])).toBe(true);
    expect(istPlatzhalter(nodes[0], nodes, [])).toBe(false);
  });
});

describe('istErststart (LB-62, LB-18 i, j)', () => {
  it('genau eine leere Frage ohne Optionen', () => {
    expect(istErststart([node('r', '')], [])).toBe(true);
    expect(istErststart([node('r', '   ')], [])).toBe(true);
  });
  it('mit dem alten Standardtext der Wurzel', () => {
    expect(istErststart([node('r', 'Was ist die grundlegende Frage?')], [])).toBe(true);
  });
  it('nicht mit Text, Bemerkung oder Optionen', () => {
    expect(istErststart([node('r', 'Auto?')], [])).toBe(false);
    expect(istErststart([node('r', '', { remark: 'x' })], [])).toBe(false);
    expect(istErststart([node('r', ''), node('z', '')], [edge('e', 'r', 'z')])).toBe(false);
  });
  it('nicht mit mehreren Fragen oder gar keiner', () => {
    expect(istErststart([node('r', ''), node('z', '')], [])).toBe(false);
    expect(istErststart([], [])).toBe(false);
  });
});

describe('wurzelId und folgefragenIds', () => {
  it('Wurzel ist die erste Frage ohne eingehende Option', () => {
    expect(wurzelId([node('a', ''), node('b', '')], [edge('e', 'a', 'b')])).toBe('a');
    expect(wurzelId([], [])).toBeNull();
  });
  it('Folgefragen ohne die Frage selbst, auch bei Kreisen ohne Endlosschleife', () => {
    const edges = [edge('e1', 'a', 'b'), edge('e2', 'b', 'c'), edge('e3', 'c', 'a')];
    expect(folgefragenIds('a', edges).sort()).toEqual(['b', 'c']);
  });
});
