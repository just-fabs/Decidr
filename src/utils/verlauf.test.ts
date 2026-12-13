import { describe, it, expect } from 'vitest';
import type { DecisionEdge, DecisionNode } from '@/types';
import {
  MAX_SCHRITTE,
  buche as bucheSchritt,
  bucheText as bucheTextSchritt,
  gleicherStand,
  leererVerlauf,
  neueAnsicht,
  rueckgaengig,
  schliesse,
  schnappschuss,
  wiederhole,
  type Schnappschuss,
  type SchrittName,
  type Verlauf,
} from './verlauf';

/** Die Namen der Schritte sind hier nur Etiketten zum Unterscheiden; im Betrieb sind es Schlüssel des Wörterbuchs (SP-41). */
const buche = (v: Verlauf, name: string, davor: Schnappschuss, danach: Schnappschuss, epoche?: number) =>
  bucheSchritt(v, name as SchrittName, davor, danach, epoche);
const bucheText = (v: Verlauf, schluessel: string, name: string, davor: Schnappschuss, danach: Schnappschuss) =>
  bucheTextSchritt(v, schluessel, name as SchrittName, davor, danach);

/** Ein Stand, an dem man die Schritte unterscheiden kann: der Titel trägt die Nummer. */
const stand = (n: number): Schnappschuss => ({ title: `Stand ${n}`, nodes: [], edges: [] });

const frage = (id: string, extra: Record<string, unknown> = {}): DecisionNode =>
  ({ id, type: 'decision', position: { x: 0, y: 0 }, data: { question: id, remark: '' }, ...extra }) as DecisionNode;
const option = (id: string, extra: Record<string, unknown> = {}): DecisionEdge =>
  ({
    id,
    source: 'a',
    target: 'b',
    type: 'decision',
    data: { label: id, reasoning: '', pros: [], cons: [] },
    ...extra,
  }) as DecisionEdge;

describe('Schnappschuss: nur, was auch in die Datei geht (L2)', () => {
  it('lässt Messwerte, Maße und Auswahl weg', () => {
    const s = schnappschuss({
      title: 'T',
      nodes: [frage('a', { measured: { width: 1, height: 2 }, width: 1, height: 2, selected: true, dragging: true })],
      edges: [option('e', { selected: true, ariaLabel: 'x', domAttributes: { a: 'b' } })],
    });
    expect(Object.keys(s.nodes[0]).sort()).toEqual(['data', 'id', 'position', 'type']);
    expect(Object.keys(s.edges[0]).sort()).toEqual(['data', 'id', 'source', 'target', 'type']);
  });

  it('behält alle Felder der Datei, auch Lage, Farbe und Versatz der Beschriftung', () => {
    const k = option('e');
    k.data = { ...k.data!, labelOffsetX: 5, labelOffsetY: -7 };
    const n = frage('a');
    n.position = { x: 12, y: 34 };
    n.data = { ...n.data, colorIndex: 2 };
    const s = schnappschuss({ title: 'T', nodes: [n], edges: [k] });
    expect(s.nodes[0].position).toEqual({ x: 12, y: 34 });
    expect(s.nodes[0].data.colorIndex).toBe(2);
    expect(s.edges[0].data).toMatchObject({ labelOffsetX: 5, labelOffsetY: -7 });
  });

  it('ändert den Stand im Speicher nicht und teilt keine Kopien mit ihm', () => {
    const n = frage('a', { measured: { width: 1, height: 2 } });
    const s = schnappschuss({ title: 'T', nodes: [n], edges: [] });
    expect(n).toHaveProperty('measured');
    expect(s.nodes[0]).not.toBe(n);
  });

  it('gleicherStand vergleicht den Inhalt', () => {
    expect(gleicherStand(stand(1), stand(1))).toBe(true);
    expect(gleicherStand(stand(1), stand(2))).toBe(false);
  });
});

describe('Rückgängig und Wiederholen (LB-38)', () => {
  it('stellt den Stand vor dem neuesten Schritt her, Wiederholen den danach', () => {
    let v = buche(leererVerlauf(), 'Option angelegt', stand(0), stand(1));
    v = buche(v, 'Option gelöscht', stand(1), stand(2));
    const zurueck = rueckgaengig(v)!;
    expect(zurueck.stand).toEqual(stand(1));
    expect(zurueck.name).toBe('Option gelöscht');
    const zurueck2 = rueckgaengig(zurueck.verlauf)!;
    expect(zurueck2.stand).toEqual(stand(0));
    expect(zurueck2.name).toBe('Option angelegt');
    expect(rueckgaengig(zurueck2.verlauf)).toBeNull();
    const vor = wiederhole(zurueck2.verlauf)!;
    expect(vor.stand).toEqual(stand(1));
    expect(vor.name).toBe('Option angelegt');
    expect(wiederhole(vor.verlauf)!.stand).toEqual(stand(2));
  });

  it('bei leerem Verlauf geschieht nichts', () => {
    expect(rueckgaengig(leererVerlauf())).toBeNull();
    expect(wiederhole(leererVerlauf())).toBeNull();
  });

  it('nach einer neuen Änderung ist Wiederholen leer', () => {
    let v = buche(leererVerlauf(), 'a', stand(0), stand(1));
    v = rueckgaengig(v)!.verlauf;
    expect(v.vor).toHaveLength(1);
    v = buche(v, 'b', stand(0), stand(5));
    expect(v.vor).toHaveLength(0);
    expect(wiederhole(v)).toBeNull();
  });

  it('ohne Änderung entsteht kein Schritt und Wiederholen bleibt erhalten', () => {
    let v = buche(leererVerlauf(), 'a', stand(0), stand(1));
    v = rueckgaengig(v)!.verlauf;
    const gleich = buche(v, 'b', stand(0), stand(0));
    expect(gleich).toBe(v);
    expect(gleich.vor).toHaveLength(1);
  });

  it('verändert den übergebenen Verlauf nicht', () => {
    const v = buche(leererVerlauf(), 'a', stand(0), stand(1));
    const kopie = JSON.stringify(v);
    rueckgaengig(v);
    expect(JSON.stringify(v)).toBe(kopie);
  });
});

describe('Der Verlauf hält die letzten 50 Schritte (LB-37)', () => {
  it('beim 51. fällt der älteste weg', () => {
    let v = leererVerlauf();
    for (let i = 0; i < MAX_SCHRITTE + 1; i++) v = buche(v, `Schritt ${i}`, stand(i), stand(i + 1));
    expect(MAX_SCHRITTE).toBe(50);
    expect(v.zurueck).toHaveLength(50);
    expect(v.zurueck[0].name).toBe('Schritt 1');
    // alle 50 lassen sich zurücknehmen; weiter zurück als bis Stand 1 geht es nicht
    let letzter: Schnappschuss | null = null;
    let zaehler = 0;
    for (let u = rueckgaengig(v); u; u = rueckgaengig(u.verlauf)) {
      letzter = u.stand;
      zaehler++;
      v = u.verlauf;
    }
    expect(zaehler).toBe(50);
    expect(letzter).toEqual(stand(1));
    expect(v.vor).toHaveLength(50);
  });

  it('auch Wiederholen bleibt bei 50', () => {
    let v = leererVerlauf();
    for (let i = 0; i < 50; i++) v = buche(v, `S${i}`, stand(i), stand(i + 1));
    for (let i = 0; i < 50; i++) v = rueckgaengig(v)!.verlauf;
    for (let i = 0; i < 50; i++) v = wiederhole(v)!.verlauf;
    expect(v.zurueck).toHaveLength(50);
    expect(v.vor).toHaveLength(0);
  });

  it('viele Eingaben in ein Feld sind ein Schritt und verdrängen nichts', () => {
    let v = leererVerlauf();
    for (let i = 0; i < 49; i++) v = buche(v, `S${i}`, stand(i), stand(i + 1));
    for (let i = 0; i < 500; i++) v = bucheText(v, 'feld', 'Frage geändert', stand(49), stand(50 + i));
    expect(v.zurueck).toHaveLength(50);
    expect(v.zurueck[0].name).toBe('S0');
  });
});

describe('Ein Schritt je Textfeld (LB-35, LB-40)', () => {
  it('vom ersten Tastendruck bis das Feld den Fokus verliert ist es ein Schritt', () => {
    let v = leererVerlauf();
    v = bucheText(v, 'a:question', 'Frage geändert', stand(0), stand(1));
    v = bucheText(v, 'a:question', 'Frage geändert', stand(1), stand(2));
    v = bucheText(v, 'a:question', 'Frage geändert', stand(2), stand(3));
    expect(v.zurueck).toHaveLength(1);
    expect(v.zurueck[0]).toMatchObject({ name: 'Frage geändert', davor: stand(0), danach: stand(3) });
    // Fokus verloren: der nächste Tastendruck beginnt einen neuen Schritt
    v = schliesse(v);
    v = bucheText(v, 'a:question', 'Frage geändert', stand(3), stand(4));
    expect(v.zurueck).toHaveLength(2);
    expect(v.zurueck[1]).toMatchObject({ davor: stand(3), danach: stand(4) });
  });

  it('ein anderes Feld ist ein anderer Schritt, auch ohne dass das erste geschlossen wurde', () => {
    let v = bucheText(leererVerlauf(), 'a:question', 'Frage geändert', stand(0), stand(1));
    v = bucheText(v, 'a:remark', 'Bemerkung geändert', stand(1), stand(2));
    expect(v.zurueck.map((s) => s.name)).toEqual(['Frage geändert', 'Bemerkung geändert']);
  });

  it('ein anderer Schritt beendet das Feld', () => {
    let v = bucheText(leererVerlauf(), 'a:question', 'Frage geändert', stand(0), stand(1));
    v = buche(v, 'Gewicht geändert', stand(1), stand(2));
    expect(v.offen).toBeNull();
    v = bucheText(v, 'a:question', 'Frage geändert', stand(2), stand(3));
    expect(v.zurueck).toHaveLength(3);
  });

  it('LB-40: Rückgängig mitten in der Eingabe nimmt die laufende Eingabe sofort zurück', () => {
    let v = bucheText(leererVerlauf(), 'a:question', 'Frage geändert', stand(0), stand(1));
    v = bucheText(v, 'a:question', 'Frage geändert', stand(1), stand(2));
    const u = rueckgaengig(v)!;
    expect(u.stand).toEqual(stand(0));
    expect(u.verlauf.offen).toBeNull();
    // Wiederholen bringt den ganzen Text zurück, nicht nur den ersten Buchstaben
    expect(wiederhole(u.verlauf)!.stand).toEqual(stand(2));
  });

  it('ein Feld, das am Ende wieder den alten Text hat, hinterlässt keinen Schritt', () => {
    let v = bucheText(leererVerlauf(), 'a:question', 'Frage geändert', stand(0), stand(1));
    v = bucheText(v, 'a:question', 'Frage geändert', stand(1), stand(0));
    expect(v.zurueck).toHaveLength(1);
    v = schliesse(v);
    expect(v.zurueck).toHaveLength(0);
    expect(rueckgaengig(v)).toBeNull();
  });
});

describe('Darstellung (Neu-Anordnen ist kein Schritt, LB-36)', () => {
  it('ein Schritt aus einer anderen Darstellung verlangt beim Zurücknehmen neues Anordnen', () => {
    let v = buche(leererVerlauf(), 'a', stand(0), stand(1));
    v = neueAnsicht(v);
    expect(rueckgaengig(v)!.neuAnordnen).toBe(true);
    const v2 = buche(v, 'b', stand(1), stand(2));
    expect(rueckgaengig(v2)!.neuAnordnen).toBe(false);
  });
});
