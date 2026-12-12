import { describe, it, expect } from 'vitest';

/** WCAG 2.x Kontrast, von Hand gerechnet (Abschnitt „Farben“ der Spec, Review-Befund R3-B1). */
function leuchtdichte(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
export function kontrast(a: string, b: string): number {
  const [hell, dunkel] = [leuchtdichte(a), leuchtdichte(b)].sort((x, y) => y - x);
  return (hell + 0.05) / (dunkel + 0.05);
}

// [Stelle, Vordergrund, Hintergrund, Mindestwert]
const TEXT: [string, string, string, number][] = [
  ['Feldname/Bezug #b4b4b4 auf Leiste #1c1c1c', '#b4b4b4', '#1c1c1c', 4.5],
  ['Platzhalter #9a9a9a auf Feld #262626 (EdgeEditor, NodeEditor)', '#9a9a9a', '#262626', 4.5],
  ['Text #f5f5f5 auf Leiste #1c1c1c', '#f5f5f5', '#1c1c1c', 4.5],
  ['Schalter, nicht gewählt #b4b4b4 auf #262626 (EdgeEditor)', '#b4b4b4', '#262626', 4.5],
  ['Schalter, gewählt #f5f5f5 auf #3a3a3a (EdgeEditor)', '#f5f5f5', '#3a3a3a', 4.5],
  ['Argument dafür/dagegen #d4d4d4 auf #1c1c1c', '#d4d4d4', '#1c1c1c', 4.5],
  ['× #b4b4b4 auf #1c1c1c', '#b4b4b4', '#1c1c1c', 4.5],
  ['Fragetext #f5f5f5 auf Hellgrau-Karte #3a3a3a (DecisionNode)', '#f5f5f5', '#3a3a3a', 4.5],
  ['Fragetext #f5f5f5 auf Grün-Karte #064e3b (DecisionNode)', '#f5f5f5', '#064e3b', 4.5],
  ['Fragetext #f5f5f5 auf Gelb-Karte #78350f (DecisionNode)', '#f5f5f5', '#78350f', 4.5],
  ['Löschen #fda4af (rose-300) auf Leiste #1c1c1c', '#fda4af', '#1c1c1c', 4.5],
];
const RAHMEN: [string, string, string, number][] = [
  ['Rahmen Eingabefeld #7a7a7a auf Leiste #1c1c1c', '#7a7a7a', '#1c1c1c', 3],
  ['Rahmen Eingabefeld #7a7a7a auf Feld #262626', '#7a7a7a', '#262626', 3],
  ['Gewähltes Gewicht, Rahmen #d4d4d4 auf #262626', '#d4d4d4', '#262626', 3],
];

describe('Kontraste (R3-B1, LB-71, LB-89)', () => {
  for (const [stelle, v, h, min] of [...TEXT, ...RAHMEN]) {
    it(`${stelle} ≥ ${min} : 1`, () => {
      expect(kontrast(v, h)).toBeGreaterThanOrEqual(min);
    });
  }
  it('die Rechnung stimmt mit den Zahlen der Spec überein', () => {
    expect(kontrast('#f5f5f5', '#1c1c1c')).toBeCloseTo(15.63, 1);
    expect(kontrast('#7a7a7a', '#1c1c1c')).toBeCloseTo(3.97, 1);
    expect(kontrast('#9a9a9a', '#262626')).toBeCloseTo(5.38, 1);
  });
});
