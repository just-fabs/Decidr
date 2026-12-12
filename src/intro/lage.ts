/** Rechenregeln für Lage von Karte und Markierung (Spec Intro IN-25 bis IN-28), ohne DOM. */
export interface Rechteck {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MARKIERUNG_ABSTAND = 6;
export const KARTE_ABSTAND = 16;
export const FENSTER_RAND = 8;
export const KARTE_BREITE = 340;

/** Rechteck der Markierung: Ziel plus 6 px ringsum (IN-25). */
export function markierung(ziel: Rechteck): Rechteck {
  return {
    x: ziel.x - MARKIERUNG_ABSTAND,
    y: ziel.y - MARKIERUNG_ABSTAND,
    w: ziel.w + 2 * MARKIERUNG_ABSTAND,
    h: ziel.h + 2 * MARKIERUNG_ABSTAND,
  };
}

const passt = (x: number, y: number, karte: { w: number; h: number }, fenster: { w: number; h: number }) =>
  x >= FENSTER_RAND &&
  y >= FENSTER_RAND &&
  x + karte.w <= fenster.w - FENSTER_RAND &&
  y + karte.h <= fenster.h - FENSTER_RAND;

const begrenze = (wert: number, min: number, max: number) => Math.max(min, Math.min(wert, Math.max(min, max)));

/**
 * IN-27 (Rechner): 16 px neben der Markierung, bevorzugt rechts, sonst unten, sonst links, sonst oben;
 * die erste Seite, auf der die Karte ganz ins Fenster passt (8 px Rand). Ziele der Kopfleiste: darunter,
 * rechtsbündig mit dem Ziel. Ohne Ziel: mittig in der Baumfläche.
 */
export function karteLage(args: {
  ziel: Rechteck | null;
  karte: { w: number; h: number };
  fenster: { w: number; h: number };
  flaeche: Rechteck;
  imKopf?: boolean;
}): { x: number; y: number } {
  const { ziel, karte, fenster, flaeche, imKopf } = args;
  const maxX = fenster.w - FENSTER_RAND - karte.w;
  const maxY = fenster.h - FENSTER_RAND - karte.h;
  if (!ziel) {
    return {
      x: begrenze(flaeche.x + (flaeche.w - karte.w) / 2, FENSTER_RAND, maxX),
      y: begrenze(flaeche.y + (flaeche.h - karte.h) / 2, FENSTER_RAND, maxY),
    };
  }
  const m = markierung(ziel);
  if (imKopf) {
    return {
      x: begrenze(ziel.x + ziel.w - karte.w, FENSTER_RAND, maxX),
      y: begrenze(m.y + m.h + KARTE_ABSTAND, FENSTER_RAND, maxY),
    };
  }
  const mitteY = begrenze(ziel.y + ziel.h / 2 - karte.h / 2, FENSTER_RAND, maxY);
  const mitteX = begrenze(ziel.x + ziel.w / 2 - karte.w / 2, FENSTER_RAND, maxX);
  const kandidaten = [
    { x: m.x + m.w + KARTE_ABSTAND, y: mitteY }, // rechts
    { x: mitteX, y: m.y + m.h + KARTE_ABSTAND }, // unten
    { x: m.x - KARTE_ABSTAND - karte.w, y: mitteY }, // links
    { x: mitteX, y: m.y - KARTE_ABSTAND - karte.h }, // oben
  ];
  const treffer = kandidaten.find((k) => passt(k.x, k.y, karte, fenster));
  const k = treffer ?? kandidaten[0];
  return { x: begrenze(k.x, FENSTER_RAND, maxX), y: begrenze(k.y, FENSTER_RAND, maxY) };
}

/** IN-28 (Handy): Karte unten, außer die Mitte des Ziels liegt in der unteren Hälfte des sichtbaren Bereichs. */
export function karteOben(ziel: Rechteck | null, sichtbar: Rechteck): boolean {
  if (!ziel) return false;
  return ziel.y + ziel.h / 2 > sichtbar.y + sichtbar.h / 2;
}

/** IN-16: Verschiebung, damit `ziel` ganz in `sichtbar` liegt (mit 8 px Rand); sonst 0. */
export function sichtVerschiebung(ziel: Rechteck, sichtbar: Rechteck): { dx: number; dy: number } {
  const d = (zMin: number, zMax: number, sMin: number, sMax: number) => {
    if (zMax - zMin > sMax - sMin - 2 * FENSTER_RAND) return sMin + (sMax - sMin) / 2 - (zMin + zMax) / 2;
    if (zMin < sMin + FENSTER_RAND) return sMin + FENSTER_RAND - zMin;
    if (zMax > sMax - FENSTER_RAND) return sMax - FENSTER_RAND - zMax;
    return 0;
  };
  return {
    dx: d(ziel.x, ziel.x + ziel.w, sichtbar.x, sichtbar.x + sichtbar.w),
    dy: d(ziel.y, ziel.y + ziel.h, sichtbar.y, sichtbar.y + sichtbar.h),
  };
}

/** Klemmt die Markierung samt 2-px-Ring ins Fenster, damit der Ring nie abgeschnitten wird (Handy, Hilfe-Knopf am Rand). */
export function imFenster(m: Rechteck, fenster: { w: number; h: number }): Rechteck {
  const rand = 2;
  const x = Math.max(rand, m.x);
  const y = Math.max(rand, m.y);
  const r = Math.min(fenster.w - rand, m.x + m.w);
  const u = Math.min(fenster.h - rand, m.y + m.h);
  return { x, y, w: Math.max(0, r - x), h: Math.max(0, u - y) };
}
