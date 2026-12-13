import { describe, it, expect, beforeEach } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';

/** E11 am Store: Startfrage übernimmt die letzte Färbung, ist ein Schritt, neue Fragen starten grau. */
const s = () => useDecisionStore.getState();
const farbe = (id: string) => s().nodes.find((n) => n.id === id)!.data.colorIndex;

function baum() {
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  const wurzel = s().nodes[0].id;
  const a = s().addOption(wurzel);
  const b = s().addOption(wurzel);
  s().leereVerlauf();
  return { wurzel, a, b };
}

describe('Startfrage und Farbe (E11)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('frischer Baum: Startfrage grau (ungefärbt)', () => {
    s().newTree();
    expect(s().nodes).toHaveLength(1);
    expect(farbe(s().nodes[0].id)).toBeUndefined();
  });

  it('Färben einer Folgefrage färbt die Startfrage mit, ein Schritt; Rückgängig stellt beide zurück', () => {
    const { wurzel, a, b } = baum();
    s().faerbe(a.nodeId, 2);
    expect(farbe(a.nodeId)).toBe(2);
    expect(farbe(wurzel)).toBe(2);
    expect(farbe(b.nodeId)).toBeUndefined();
    expect(s().verlauf.zurueck).toHaveLength(1);
    s().rueckgaengig();
    expect(farbe(a.nodeId)).toBeUndefined();
    expect(farbe(wurzel)).toBeUndefined();
    s().wiederholen();
    expect(farbe(wurzel)).toBe(2);
  });

  it('letzte Färbung gewinnt; Rückgängig nimmt nur die letzte zurück', () => {
    const { wurzel, a, b } = baum();
    s().faerbe(a.nodeId, 2);
    s().faerbe(b.nodeId, 3);
    expect(farbe(wurzel)).toBe(3);
    s().rueckgaengig();
    expect(farbe(wurzel)).toBe(2);
    expect(farbe(b.nodeId)).toBeUndefined();
  });

  it('neue Folgefrage übernimmt nicht die letzte Färbung', () => {
    const { wurzel, a } = baum();
    s().faerbe(a.nodeId, 2);
    const neu = s().addOption(a.nodeId);
    expect(farbe(neu.nodeId)).toBeUndefined();
    const neu2 = s().addOption(wurzel);
    expect(farbe(neu2.nodeId)).toBeUndefined();
  });
});
