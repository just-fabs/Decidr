import { describe, it, expect } from 'vitest';
import {
  auswerten,
  berechneWertung,
  formatWertung,
  fragenListe,
  startFrageId,
  wirksameFrageId,
  wurzelId,
  markierterWegId,
  leertextText,
} from '@/utils/auswertung';
import type { DecisionEdge, DecisionNode, ProConItem } from '@/types';

const item = (id: string, weight: number): ProConItem => ({ id, text: '', weight });
const node = (id: string, question = id): DecisionNode => ({
  id,
  type: 'decision',
  position: { x: 0, y: 0 },
  data: { question, remark: '' },
});
const edge = (
  id: string,
  source: string,
  target: string,
  label: string,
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
    pros: pros.map((w, i) => item(`${id}p${i}`, w)),
    cons: cons.map((w, i) => item(`${id}c${i}`, w)),
  },
});

/** Beispielwerte der Spec (Abschnitt „Beispielwerte im Mockup“) */
const edges = [
  edge('e1', 'r', 'a', 'Tailnet über Caddy', [3, 2], [2]),
  edge('e2', 'r', 'b', 'Nur lokal', [3, 2], [3]),
  edge('e3', 'r', 'c', 'Öffentlich auf Netlify', [2], [2, 1]),
  edge('e4', 'r', 'd', 'Noch nicht entscheiden'),
];

describe('Rechenregel (AW-14, AW-15, AW-17, AW-19)', () => {
  it('Wertung = Summe dafür minus Summe dagegen, nichts gerundet', () => {
    expect(berechneWertung([item('a', 3), item('b', 2)], [item('c', 2)])).toEqual({
      pro: 5,
      con: 2,
      gesamt: 3,
      bewertet: true,
    });
  });

  it('ein Argument ohne Text zählt (AW-15)', () => {
    const w = berechneWertung([{ id: 'x', text: '', weight: 2 }], []);
    expect(w.gesamt).toBe(2);
  });

  it('bewertet erst mit mindestens einem Argument (AW-19)', () => {
    expect(berechneWertung([], []).bewertet).toBe(false);
    expect(berechneWertung(undefined, undefined).bewertet).toBe(false);
    expect(berechneWertung([], [item('a', 1)]).bewertet).toBe(true);
  });

  it('schreibt Wertungen wie am Weg: +3, 0, -1 (AW-17)', () => {
    expect(formatWertung(3)).toBe('+3');
    expect(formatWertung(0)).toBe('0');
    expect(formatWertung(-1)).toBe('-1');
    // R10-K4: Kommazahlen mit Komma
    expect(formatWertung(2.5)).toBe('+2,5');
    expect(formatWertung(-0.5)).toBe('-0,5');
  });
});

describe('Optionen und Rang (AW-16, AW-20, AW-21)', () => {
  it('zählt nur die Wege, die von der Frage ausgehen (AW-16)', () => {
    const tief = [...edges, edge('e9', 'a', 'x', 'Tiefer', [3])];
    expect(auswerten('r', tief).optionen.map((o) => o.edgeId)).toEqual(['e1', 'e2', 'e3', 'e4']);
  });

  it('sortiert bewertete absteigend, nicht bewertete zuletzt in edges-Reihenfolge', () => {
    const a = auswerten('r', edges);
    expect(a.optionen.map((o) => [o.name, o.wertung, o.bewertet])).toEqual([
      ['Tailnet über Caddy', 3, true],
      ['Nur lokal', 2, true],
      ['Öffentlich auf Netlify', -1, true],
      ['Noch nicht entscheiden', 0, false],
    ]);
  });

  it('unbewertete bleiben auch bei Wertung 0 hinten, bewertete mit 0 davor', () => {
    const e = [
      edge('u1', 'r', 'a', 'unbewertet'),
      edge('n0', 'r', 'b', 'null', [2], [2]),
      edge('u2', 'r', 'c', 'unbewertet 2'),
    ];
    expect(auswerten('r', e).optionen.map((o) => o.edgeId)).toEqual(['n0', 'u1', 'u2']);
  });

  it('bei gleicher Wertung gilt die Reihenfolge in edges (AW-20)', () => {
    const e = [edge('x', 'r', 'a', 'X', [1]), edge('y', 'r', 'b', 'Y', [2]), edge('z', 'r', 'c', 'Z', [2])];
    expect(auswerten('r', e).optionen.map((o) => o.edgeId)).toEqual(['y', 'z', 'x']);
  });

  it('Option ohne Namen heißt „Option ohne Namen“ (AW-30)', () => {
    const e = [edge('x', 'r', 'a', '   ', [1]), edge('y', 'r', 'b', '', [2])];
    expect(auswerten('r', e).optionen.map((o) => o.name)).toEqual(['Option ohne Namen', 'Option ohne Namen']);
  });
});

describe('Vorne, Gleichstand, zu wenig bewertet (AW-22 bis AW-24, AW-38)', () => {
  it('eine Option liegt vorne, wenn ihre Wertung größer ist als jede andere (AW-22)', () => {
    const a = auswerten('r', edges);
    expect(a.vorneEdgeId).toBe('e1');
    expect(a.gleichstand).toBe(false);
    expect(a.optionen.map((o) => o.marke)).toEqual(['vorne', null, null, null]);
    expect(markierterWegId('r', edges)).toBe('e1');
  });

  it('Gleichstand an der Spitze: keine Option vorne, Marke Gleichstand (AW-23)', () => {
    const e = [
      edge('e1', 'r', 'a', 'Tailnet über Caddy', [3, 2], [2]),
      edge('e2', 'r', 'b', 'Nur lokal', [3, 2, 1], [3]),
      edge('e3', 'r', 'c', 'Öffentlich auf Netlify', [2], [2, 1]),
    ];
    const a = auswerten('r', e);
    expect(a.vorneEdgeId).toBeNull();
    expect(a.gleichstand).toBe(true);
    expect(a.optionen.map((o) => o.marke)).toEqual(['gleichstand', 'gleichstand', null]);
    expect(markierterWegId('r', e)).toBeNull();
  });

  it('Gleichstand weiter hinten ist kein Gleichstand an der Spitze', () => {
    const e = [edge('x', 'r', 'a', 'X', [3]), edge('y', 'r', 'b', 'Y', [1]), edge('z', 'r', 'c', 'Z', [1])];
    const a = auswerten('r', e);
    expect(a.vorneEdgeId).toBe('x');
    expect(a.optionen.map((o) => o.marke)).toEqual(['vorne', null, null]);
  });

  it('unbewertete Option rutscht bei Spitzenwertung 0 nicht nach vorne (R3-S1)', () => {
    // Zwei bewertete Optionen mit Wertung 0 (dafür 2, dagegen 2) und eine unbewertete (ebenfalls rechnerisch 0).
    const e = [edge('u', 'r', 'a', 'U'), edge('x', 'r', 'b', 'X', [2], [2]), edge('y', 'r', 'c', 'Y', [1], [1])];
    const a = auswerten('r', e);
    expect(a.optionen.map((o) => o.bewertet)).toEqual([true, true, false]);
    // Gleichstand nur zwischen den beiden bewerteten, die unbewertete trägt keine Marke
    expect(a.gleichstand).toBe(true);
    expect(a.optionen.map((o) => [o.edgeId, o.marke])).toEqual([
      ['x', 'gleichstand'],
      ['y', 'gleichstand'],
      ['u', null],
    ]);
    expect(a.satz?.kopf).toBe('Gleichstand: X und Y haben beide 0.');
  });

  it('unbewertete Option mit Wertung 0 liegt nie vorne, auch wenn die bewertete darunter liegt (R3-S1)', () => {
    const e = [edge('u', 'r', 'a', 'U'), edge('x', 'r', 'b', 'X', [1], [2]), edge('y', 'r', 'c', 'Y', [1], [3])];
    const a = auswerten('r', e);
    expect(a.vorneEdgeId).toBe('x');
    expect(a.optionen.map((o) => o.edgeId)).toEqual(['x', 'y', 'u']);
    expect(a.optionen.find((o) => o.edgeId === 'u')?.marke).toBeNull();
    expect(markierterWegId('r', e)).toBe('x');
  });

  it('weniger als zwei bewertete Optionen: kein Satz, keine Marke, keine Markierung (AW-24, AW-38)', () => {
    const e = [edge('x', 'r', 'a', 'X', [3]), edge('y', 'r', 'b', 'Y'), edge('z', 'r', 'c', 'Z')];
    const a = auswerten('r', e);
    expect(a.satz).toBeNull();
    expect(a.vorneEdgeId).toBeNull();
    expect(a.optionen.every((o) => o.marke === null)).toBe(true);
    expect(a.optionen).toHaveLength(3); // Liste steht trotzdem da
    expect(a.leertext).toBe('zu-wenig-bewertet');
  });
});

describe('Satz (AW-25 bis AW-28)', () => {
  it('Abstand 1: „einen Punkt“, knapp', () => {
    const a = auswerten('r', edges);
    expect(a.satz).toEqual({
      kopf: 'Tailnet über Caddy liegt vorne, einen Punkt vor Nur lokal.',
      zusatz: 'Knapp. Ein starkes Argument mehr kann das Ergebnis drehen.',
    });
  });

  it('Abstand 2: Ziffer, noch knapp', () => {
    const e = [edge('x', 'r', 'a', 'A', [4]), edge('y', 'r', 'b', 'B', [2])];
    const a = auswerten('r', e);
    expect(a.satz?.kopf).toBe('A liegt vorne, 2 Punkte vor B.');
    expect(a.satz?.zusatz).toBe('Knapp. Ein starkes Argument mehr kann das Ergebnis drehen.');
  });

  it('Abstand 3 und mehr: deutlich; Abstand zur zweiten Option der Liste', () => {
    const e = [edge('x', 'r', 'a', 'A', [3, 3]), edge('y', 'r', 'b', 'B', [3]), edge('z', 'r', 'c', 'C', [], [3])];
    const a = auswerten('r', e);
    expect(a.satz?.kopf).toBe('A liegt vorne, 3 Punkte vor B.');
    expect(a.satz?.zusatz).toBe('Deutlich. Ein einzelnes Argument dreht das Ergebnis nicht.');
    const spec320 = [edge('x', 'r', 'a', 'Kurzer Name', [3, 2], [1]), edge('y', 'r', 'b', 'IP', [1], [2])];
    expect(auswerten('r', spec320).satz?.kopf).toBe('Kurzer Name liegt vorne, 5 Punkte vor IP.');
  });

  it('Gleichstand zu zweit: „beide“, Wertung wie am Weg', () => {
    const e = [edge('x', 'r', 'a', 'A', [3]), edge('y', 'r', 'b', 'B', [3]), edge('z', 'r', 'c', 'C', [1])];
    expect(auswerten('r', e).satz).toEqual({
      kopf: 'Gleichstand: A und B haben beide +3.',
      zusatz: 'Ein Argument mehr entscheidet.',
    });
  });

  it('Gleichstand zu dritt: „alle“, Namen in Listen-Reihenfolge', () => {
    const e = [edge('x', 'r', 'a', 'A', [2], [2]), edge('y', 'r', 'b', 'B', [1], [1]), edge('z', 'r', 'c', 'C', [3], [3])];
    expect(auswerten('r', e).satz?.kopf).toBe('Gleichstand: A, B und C haben alle 0.');
  });

  it('Gleichstand bei negativer Wertung: -1', () => {
    const e = [edge('x', 'r', 'a', 'A', [], [1]), edge('y', 'r', 'b', 'B', [], [1])];
    expect(auswerten('r', e).satz?.kopf).toBe('Gleichstand: A und B haben beide -1.');
  });

  it('Option ohne Namen erscheint im Satz', () => {
    const e = [edge('x', 'r', 'a', '', [3]), edge('y', 'r', 'b', 'B', [1])];
    expect(auswerten('r', e).satz?.kopf).toBe('Option ohne Namen liegt vorne, 2 Punkte vor B.');
  });
});

describe('Leertexte (AW-29)', () => {
  it('Frage ohne Option: keine Liste', () => {
    const a = auswerten('a', edges);
    expect(a.leertext).toBe('keine-option');
    expect(a.optionen).toEqual([]);
    expect(leertextText(a.leertext!)).toBe(
      'Diese Frage hat noch keine Optionen. Leg mit „+ Option hinzufügen“ an der Frage eine an.',
    );
  });

  it('Frage mit genau einer Option (auch wenn bewertet)', () => {
    const a = auswerten('r', [edge('x', 'r', 'a', 'A', [3])]);
    expect(a.leertext).toBe('eine-option');
    expect(leertextText('eine-option')).toBe('Noch nichts zu vergleichen. Diese Frage hat erst eine Option.');
    expect(a.optionen).toHaveLength(1);
  });

  it('zwei und mehr Optionen, weniger als zwei bewertet', () => {
    const a = auswerten('r', [edge('x', 'r', 'a', 'A', [3]), edge('y', 'r', 'b', 'B')]);
    expect(a.leertext).toBe('zu-wenig-bewertet');
    expect(leertextText('zu-wenig-bewertet')).toBe(
      'Noch nichts zu vergleichen. Gib mindestens zwei Optionen dieser Frage ein Argument.',
    );
  });

  it('keine Frage: wie ohne Option', () => {
    expect(auswerten(null, edges).leertext).toBe('keine-option');
  });
});

describe('Balken (AW-32)', () => {
  it('Länge = Summe ÷ M × 50 %, M = größte einzelne Summe der bewerteten Optionen', () => {
    const a = auswerten('r', edges); // M = 5
    expect(a.optionen.map((o) => [o.proProzent, o.conProzent])).toEqual([
      [50, 20],
      [50, 30],
      [20, 30],
      [0, 0],
    ]);
  });

  it('Gleichstand-Beispiel: M = 6', () => {
    const e = [edge('e1', 'r', 'a', 'T', [3, 2], [2]), edge('e2', 'r', 'b', 'L', [3, 2, 1], [3])];
    const [t, l] = auswerten('r', e).optionen;
    expect(t.proProzent).toBeCloseTo(41.67, 1);
    expect(t.conProzent).toBeCloseTo(16.67, 1);
    expect(l.proProzent).toBe(50);
    expect(l.conProzent).toBe(25);
  });

  it('Summe 0 hat keinen Teil', () => {
    const [o] = auswerten('r', [edge('x', 'r', 'a', 'X', [2]), edge('y', 'r', 'b', 'Y', [1])]).optionen;
    expect(o.conProzent).toBe(0);
  });
});

describe('Frage wählen (AW-9, AW-11, AW-13)', () => {
  const baum = [node('r'), node('a'), node('b'), node('c')];
  const kanten = [edge('1', 'r', 'a', 'A'), edge('2', 'r', 'b', 'B'), edge('3', 'a', 'c', 'C')];

  it('Wurzel = erste Frage ohne eingehenden Weg', () => {
    expect(wurzelId(baum, kanten)).toBe('r');
  });

  it('Reihenfolge: gewählte Frage, Ausgangsfrage des gewählten Wegs, zuletzt ausgewertete, Wurzel', () => {
    const basis = { nodes: baum, edges: kanten, selectedNodeId: null, selectedEdgeId: null, letzteFrageId: null };
    expect(startFrageId({ ...basis, selectedNodeId: 'b', selectedEdgeId: '3', letzteFrageId: 'a' })).toBe('b');
    expect(startFrageId({ ...basis, selectedEdgeId: '3', letzteFrageId: 'b' })).toBe('a');
    expect(startFrageId({ ...basis, letzteFrageId: 'b' })).toBe('b');
    expect(startFrageId({ ...basis, letzteFrageId: 'gibt-es-nicht' })).toBe('r');
    expect(startFrageId(basis)).toBe('r');
  });

  it('gelöschte ausgewertete Frage: Wurzel gilt (AW-13)', () => {
    expect(wirksameFrageId(baum, kanten, 'weg')).toBe('r');
    expect(wirksameFrageId(baum, kanten, 'b')).toBe('b');
  });

  it('Auswahlliste: nur Fragen mit Option, Tiefe zuerst, dazu die ausgewertete ohne Option', () => {
    const t = [node('r'), node('a'), node('b'), node('c'), node('d')];
    const k = [
      edge('1', 'r', 'a', 'A'),
      edge('2', 'r', 'b', 'B'),
      edge('3', 'a', 'c', 'C'),
      edge('4', 'b', 'd', 'D'),
    ];
    expect(fragenListe(t, k).map((n) => n.id)).toEqual(['r', 'a', 'b']);
    expect(fragenListe(t, k, 'c').map((n) => n.id)).toEqual(['r', 'a', 'b', 'c']);
  });
});
