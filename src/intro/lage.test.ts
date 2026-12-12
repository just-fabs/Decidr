import { describe, it, expect } from 'vitest';
import { imFenster, karteLage, karteOben, markierung, sichtVerschiebung } from './lage';

const fenster = { w: 1280, h: 800 };
const flaeche = { x: 0, y: 52, w: 1280, h: 748 };
const karte = { w: 340, h: 200 };

describe('Lage von Markierung und Karte (IN-25 bis IN-28)', () => {
  it('Markierung: 6 px Abstand ringsum', () => {
    expect(markierung({ x: 100, y: 100, w: 50, h: 20 })).toEqual({ x: 94, y: 94, w: 62, h: 32 });
  });

  it('ohne Ziel: Karte mittig in der Baumfläche', () => {
    expect(karteLage({ ziel: null, karte, fenster, flaeche })).toEqual({ x: 470, y: 326 });
  });

  it('bevorzugt rechts, 16 px neben der Markierung', () => {
    const l = karteLage({ ziel: { x: 100, y: 300, w: 200, h: 60 }, karte, fenster, flaeche });
    expect(l.x).toBe(100 + 200 + 6 + 16);
  });

  it('passt rechts nicht, steht sie unten', () => {
    const ziel = { x: 900, y: 300, w: 300, h: 60 };
    const l = karteLage({ ziel, karte, fenster, flaeche });
    expect(l.y).toBe(300 + 60 + 6 + 16);
  });

  it('Ziel in der Kopfleiste: darunter, rechtsbündig mit dem Ziel', () => {
    const ziel = { x: 1200, y: 10, w: 60, h: 32 };
    const l = karteLage({ ziel, karte, fenster, flaeche, imKopf: true });
    expect(l.x).toBe(1200 + 60 - 340);
    expect(l.y).toBe(10 - 6 + 32 + 12 + 16);
  });

  it('bleibt mit 8 px Rand im Fenster', () => {
    const l = karteLage({ ziel: { x: 1270, y: 790, w: 8, h: 8 }, karte, fenster, flaeche });
    expect(l.x + karte.w).toBeLessThanOrEqual(fenster.w - 8);
    expect(l.y + karte.h).toBeLessThanOrEqual(fenster.h - 8);
  });

  it('Handy: Karte oben, wenn die Mitte des Ziels in der unteren Hälfte liegt', () => {
    expect(karteOben({ x: 0, y: 600, w: 100, h: 40 }, { x: 0, y: 52, w: 390, h: 700 })).toBe(true);
    expect(karteOben({ x: 0, y: 100, w: 100, h: 40 }, { x: 0, y: 52, w: 390, h: 700 })).toBe(false);
    expect(karteOben(null, { x: 0, y: 52, w: 390, h: 700 })).toBe(false);
  });

  it('IN-16: Verschiebung nur, wenn das Ziel nicht ganz sichtbar ist', () => {
    const sicht = { x: 0, y: 0, w: 1000, h: 800 };
    expect(sichtVerschiebung({ x: 100, y: 100, w: 50, h: 50 }, sicht)).toEqual({ dx: 0, dy: 0 });
    expect(sichtVerschiebung({ x: -30, y: 100, w: 50, h: 50 }, sicht)).toEqual({ dx: 38, dy: 0 });
    expect(sichtVerschiebung({ x: 100, y: 780, w: 50, h: 50 }, sicht)).toEqual({ dx: 0, dy: -38 });
  });
});

describe('imFenster: Ring bleibt im Fenster (R13-K3)', () => {
  const handyFenster = { w: 320, h: 640 };
  it('klemmt oben an den Rand mit 2 px Platz für den Ring', () => {
    expect(imFenster({ x: 262, y: -2, w: 56, h: 52 }, handyFenster)).toEqual({ x: 262, y: 2, w: 56, h: 48 });
  });
  it('klemmt rechts und unten', () => {
    expect(imFenster({ x: 300, y: 600, w: 40, h: 60 }, handyFenster)).toEqual({ x: 300, y: 600, w: 18, h: 38 });
  });
  it('lässt eine Markierung im Fenster unverändert', () => {
    const m = { x: 10, y: 20, w: 100, h: 50 };
    expect(imFenster(m, handyFenster)).toEqual(m);
  });
});
