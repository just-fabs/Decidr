import { describe, it, expect } from 'vitest';
import { blasenPlatz, ueberdeckung, verschiebung, zentrierung, type Rechteck } from './ansicht';

const R = (x: number, y: number, w: number, h: number): Rechteck => ({ x, y, w, h });

describe('verschiebung (LB-8)', () => {
  const sichtbar = R(0, 0, 1000, 600);
  it('liegt das Element im sichtbaren Teil, bleibt alles, wie es ist', () => {
    expect(verschiebung(R(100, 100, 200, 40), sichtbar)).toEqual({ dx: 0, dy: 0 });
  });
  it('ragt es rechts unter die Leiste, geht es genau so weit nach links, wie nötig (mit 16 px Rand)', () => {
    expect(verschiebung(R(900, 100, 200, 40), sichtbar)).toEqual({ dx: -116, dy: 0 });
  });
  it('unten und oben, links', () => {
    expect(verschiebung(R(100, 590, 200, 40), sichtbar)).toEqual({ dx: 0, dy: -46 });
    expect(verschiebung(R(100, -30, 200, 40), sichtbar)).toEqual({ dx: 0, dy: 46 });
    expect(verschiebung(R(-50, 100, 100, 40), sichtbar)).toEqual({ dx: 66, dy: 0 });
  });
  it('ist es größer als der sichtbare Teil, zeigt es seinen Anfang', () => {
    expect(verschiebung(R(-300, 100, 2000, 40), sichtbar)).toEqual({ dx: 316, dy: 0 });
  });
});

describe('zentrierung (LB-58)', () => {
  it('legt die Mitte des Elements in die Mitte des Teils über dem Blatt', () => {
    // Fläche 390 × 700, Blatt 280 hoch → sichtbar 390 × 420; Element 100 × 40 bei (20, 600)
    const d = zentrierung(R(20, 600, 100, 40), R(0, 0, 390, 420));
    expect(d).toEqual({ dx: 195 - 70, dy: 210 - 620 });
  });
});

describe('blasenPlatz (LB-60: nichts verdecken)', () => {
  const flaeche = R(0, 0, 400, 600);
  const blase = { w: 200, h: 60 };
  const besitzer = R(100, 300, 120, 40);
  const basis = { besitzer, ankerX: 110, blase, flaeche };

  it('ohne Hindernis steht die Blase über dem Besitzer', () => {
    const p = blasenPlatz({ ...basis, hindernisse: [] });
    expect(p.seite).toBe('oben');
    expect(p.y).toBe(300 - 8 - 60);
    expect(ueberdeckung({ x: p.x, y: p.y, ...blase }, besitzer)).toBe(0);
  });
  it('steht über dem Besitzer eine andere Frage, wandert die Blase darunter (das Handy-Baum-Problem)', () => {
    const folgefrage = R(80, 200, 200, 80);
    const p = blasenPlatz({ ...basis, hindernisse: [folgefrage] });
    expect(p.seite).toBe('unten');
    expect(ueberdeckung({ x: p.x, y: p.y, ...blase }, folgefrage)).toBe(0);
  });
  it('oben und unten direkt belegt: die Blase verdeckt trotzdem nichts', () => {
    const p = blasenPlatz({ ...basis, hindernisse: [R(0, 200, 400, 90), R(0, 350, 400, 90)] });
    for (const h of [R(0, 200, 400, 90), R(0, 350, 400, 90)]) {
      expect(ueberdeckung({ x: p.x, y: p.y, ...blase }, h)).toBe(0);
    }
  });
  it('steht ein ganzer Stapel von Beschriftungen darüber und darunter, rückt die Blase daran vorbei (Handy-Baum)', () => {
    // drei Beschriftungen übereinander, der Besitzer ist die mittlere; Platz links und rechts ist zu schmal
    const stapel = [R(60, 250, 140, 30), R(100, 300, 120, 40), R(60, 350, 140, 30)];
    const p = blasenPlatz({
      besitzer: stapel[1],
      ankerX: 110,
      blase,
      flaeche: R(0, 0, 400, 600),
      hindernisse: [stapel[0], stapel[2], R(0, 255, 60, 120), R(230, 255, 170, 120)],
    });
    const r = { x: p.x, y: p.y, ...blase };
    for (const h of [stapel[0], stapel[2], R(0, 255, 60, 120), R(230, 255, 170, 120)]) expect(ueberdeckung(r, h)).toBe(0);
    expect(r.y + r.h <= 250 || r.y >= 380).toBe(true);
  });
  it('bleibt in der Fläche (nicht über den Rand hinaus), auch am Rand des Bildschirms', () => {
    const p = blasenPlatz({ ...basis, besitzer: R(0, 300, 120, 40), ankerX: 5, hindernisse: [] });
    expect(p.x).toBeGreaterThanOrEqual(0);
    const p2 = blasenPlatz({ ...basis, besitzer: R(300, 300, 100, 40), ankerX: 395, hindernisse: [] });
    expect(p2.x + blase.w).toBeLessThanOrEqual(400);
  });
  it('oben aus der Fläche: unten wählen', () => {
    const p = blasenPlatz({ ...basis, besitzer: R(100, 10, 120, 40), hindernisse: [] });
    expect(p.seite).toBe('unten');
  });
});
