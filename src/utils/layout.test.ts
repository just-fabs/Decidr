import { describe, it, expect } from 'vitest';
import Dagre from '@dagrejs/dagre';
import type { DecisionEdge, DecisionNode, ViewMode } from '@/types';
import { PLATZHALTER_MASSE, knotenMasse, ordneAn } from './layout';

const node = (id: string, question: string, remark = ''): DecisionNode => ({
  id,
  type: 'decision',
  position: { x: 0, y: 0 },
  data: { question, remark },
});
const edge = (id: string, source: string, target: string): DecisionEdge => ({
  id,
  source,
  target,
  type: 'decision',
  data: { label: 'x', reasoning: '', pros: [], cons: [] },
});

/** Die Anordnung von `main` vor „Leichter bauen“ Schritt 2, eins zu eins (Dagre, feste Größen je Darstellung). */
function alteAnordnung(nodes: DecisionNode[], edges: DecisionEdge[], viewMode: ViewMode) {
  const masse = (n: DecisionNode) => {
    const hasRemark = !!n.data.remark;
    if (viewMode === 'simple') return { width: 200, height: 60 };
    return { width: viewMode === 'normal' ? 260 : 280, height: 52 + (hasRemark ? 32 : 20) };
  };
  const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 120, marginx: 40, marginy: 40 });
  nodes.forEach((n) => g.setNode(n.id, masse(n)));
  edges.forEach((e) => g.setEdge(e.source, e.target));
  Dagre.layout(g);
  return nodes.map((n) => ({ id: n.id, x: g.node(n.id).x - masse(n).width / 2, y: g.node(n.id).y - masse(n).height / 2 }));
}

describe('Größen (LB-12, „Keine Änderung am Layout außer der Größe des Platzhalters“)', () => {
  it('Platzhalter 160 × 40, in jeder Darstellung', () => {
    expect(PLATZHALTER_MASSE).toEqual({ width: 160, height: 40 });
    for (const m of ['simple', 'normal', 'detailed'] as const) {
      expect(knotenMasse(m, { question: '', remark: '' }, true)).toEqual({ width: 160, height: 40 });
    }
  });
  it('alle anderen Fragen behalten ihre Größe', () => {
    const d = { question: 'x', remark: '' };
    const m = { question: 'x', remark: 'y' };
    expect(knotenMasse('simple', d)).toEqual({ width: 200, height: 60 });
    expect(knotenMasse('normal', d)).toEqual({ width: 260, height: 72 });
    expect(knotenMasse('normal', m)).toEqual({ width: 260, height: 84 });
    expect(knotenMasse('detailed', d)).toEqual({ width: 280, height: 72 });
    expect(knotenMasse('detailed', m)).toEqual({ width: 280, height: 84 });
  });
});

describe('ordneAn: Bäume ohne Platzhalter liegen genau wie vorher', () => {
  const nodes = [
    node('r', 'Wo hosten?'),
    node('a', 'Welche Adresse?', 'Bemerkung'),
    node('b', 'Und dann?'),
    node('c', 'Noch eine'),
    node('d', 'Ganz hinten'),
  ];
  const edges = [edge('e1', 'r', 'a'), edge('e2', 'r', 'b'), edge('e3', 'a', 'c'), edge('e4', 'b', 'd')];
  // jede Frage hat eine Option oder ist die Wurzel; c und d sind Blätter mit Text, also echte Fragen
  it.each(['simple', 'normal', 'detailed'] as const)('Darstellung %s', (modus) => {
    const neu = ordneAn(nodes, edges, modus).map((n) => ({ id: n.id, x: n.position.x, y: n.position.y }));
    expect(neu).toEqual(alteAnordnung(nodes, edges, modus));
  });
});

describe('ordneAn mit Platzhaltern', () => {
  it('der Platzhalter belegt nur 160 × 40: seine Mitte liegt dort, wo Dagre ihn mit dieser Größe hinsetzt', () => {
    const nodes = [node('r', 'Wo?'), node('z', '')];
    const edges = [edge('e', 'r', 'z')];
    const neu = ordneAn(nodes, edges, 'normal');
    const r = neu[0].position;
    const z = neu[1].position;
    // Wurzel 260 × 72, Abstand 120 zwischen den Spalten: Platzhalter beginnt 120 nach dem rechten Rand der Wurzel
    expect(z.x - (r.x + 260)).toBe(120);
    // beide auf einer Mittellinie
    expect(z.y + 20).toBeCloseTo(r.y + 36);
  });
});
