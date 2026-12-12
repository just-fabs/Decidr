/**
 * Reine Rechenhelfer für Ansicht und Hinweis-Blase (LB-8, LB-58, LB-60).
 * Alle Rechtecke in Bildschirm-Pixeln (x, y = linke obere Ecke).
 */

export interface Rechteck {
  x: number;
  y: number;
  w: number;
  h: number;
}

function achse(pos: number, laenge: number, start: number, gesamt: number, rand: number): number {
  const min = start + rand;
  const max = start + gesamt - rand;
  if (laenge > max - min) return min - pos; // größer als der sichtbare Teil: Anfang zeigen
  if (pos < min) return min - pos;
  if (pos + laenge > max) return max - (pos + laenge);
  return 0;
}

/**
 * LB-8: Wie weit muss die Ansicht verschoben werden, damit `rect` ganz im sichtbaren Teil liegt?
 * So wenig wie nötig; liegt es schon drin, ist die Verschiebung 0.
 */
export function verschiebung(rect: Rechteck, sichtbar: Rechteck, rand = 16): { dx: number; dy: number } {
  return {
    dx: achse(rect.x, rect.w, sichtbar.x, sichtbar.w, rand),
    dy: achse(rect.y, rect.h, sichtbar.y, sichtbar.h, rand),
  };
}

/** LB-58: Verschiebung, die die Mitte von `rect` auf die Mitte des sichtbaren Teils legt. */
export function zentrierung(rect: Rechteck, sichtbar: Rechteck): { dx: number; dy: number } {
  return {
    dx: sichtbar.x + sichtbar.w / 2 - (rect.x + rect.w / 2),
    dy: sichtbar.y + sichtbar.h / 2 - (rect.y + rect.h / 2),
  };
}

export function ueberdeckung(a: Rechteck, b: Rechteck): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export type BlasenSeite = 'oben' | 'unten' | 'rechts' | 'links';

/**
 * LB-60: Wo steht die Hinweis-Blase, ohne etwas zu verdecken? Für jede Seite (oben, unten, rechts, links)
 * beginnt sie am Besitzer (Abstand `abstand`) und rückt Hindernis für Hindernis nach außen, bis sie keines mehr
 * berührt. Danach zählt jede Stelle, die in der Fläche liegt und nichts berührt; die nächste zum Besitzer gewinnt.
 * Gibt es keine, gilt die mit der kleinsten Überdeckung (Teile außerhalb der Fläche zählen doppelt).
 */
export function blasenPlatz(args: {
  besitzer: Rechteck;
  /** Mitte des „?“-Knopfs, an der die Blase oben und unten ausgerichtet wird */
  ankerX: number;
  blase: { w: number; h: number };
  flaeche: Rechteck;
  hindernisse: Rechteck[];
  abstand?: number;
}): { x: number; y: number; seite: BlasenSeite } {
  const { besitzer, ankerX, blase, flaeche, hindernisse, abstand = 8 } = args;
  const klemme = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));
  const xMitAnker = klemme(ankerX - blase.w / 2, flaeche.x + 4, flaeche.x + flaeche.w - blase.w - 4);
  const yMitBesitzer = klemme(
    besitzer.y + besitzer.h / 2 - blase.h / 2,
    flaeche.y + 4,
    flaeche.y + flaeche.h - blase.h - 4,
  );
  const rect = (x: number, y: number): Rechteck => ({ x, y, w: blase.w, h: blase.h });
  const beruehrt = (r: Rechteck) => hindernisse.filter((h) => ueberdeckung(r, h) > 0);

  /** Von der Anfangsstelle `schritt` mal an dem vorbei, was im Weg steht (höchstens 12 Hindernisse) */
  const rueckeVorbei = (seite: BlasenSeite, x: number, y: number) => {
    for (let i = 0; i < 12; i++) {
      const im = beruehrt(rect(x, y));
      if (im.length === 0) break;
      if (seite === 'oben') y = Math.min(...im.map((h) => h.y)) - abstand - blase.h;
      else if (seite === 'unten') y = Math.max(...im.map((h) => h.y + h.h)) + abstand;
      else if (seite === 'rechts') x = Math.max(...im.map((h) => h.x + h.w)) + abstand;
      else x = Math.min(...im.map((h) => h.x)) - abstand - blase.w;
    }
    return { x, y };
  };

  const start: { seite: BlasenSeite; x: number; y: number }[] = [
    { seite: 'oben', x: xMitAnker, y: besitzer.y - abstand - blase.h },
    { seite: 'unten', x: xMitAnker, y: besitzer.y + besitzer.h + abstand },
    { seite: 'rechts', x: besitzer.x + besitzer.w + abstand, y: yMitBesitzer },
    { seite: 'links', x: besitzer.x - abstand - blase.w, y: yMitBesitzer },
  ];
  const mitteX = besitzer.x + besitzer.w / 2;
  const mitteY = besitzer.y + besitzer.h / 2;

  let beste: { seite: BlasenSeite; x: number; y: number } | null = null;
  let besterWert = Infinity;
  let naechste: { seite: BlasenSeite; x: number; y: number } | null = null;
  let naechsterAbstand = Infinity;
  for (const k of start) {
    const p = rueckeVorbei(k.seite, k.x, k.y);
    const r = rect(p.x, p.y);
    const innen = ueberdeckung(r, flaeche);
    const ausserhalb = blase.w * blase.h - innen;
    const weg = Math.hypot(p.x + blase.w / 2 - mitteX, p.y + blase.h / 2 - mitteY);
    const verdeckt = hindernisse.reduce((sum, h) => sum + ueberdeckung(r, h), 0);
    if (ausserhalb === 0 && verdeckt === 0 && weg < naechsterAbstand) {
      naechsterAbstand = weg;
      naechste = { seite: k.seite, ...p };
    }
    const wert = verdeckt + ausserhalb * 2;
    if (wert < besterWert) {
      besterWert = wert;
      beste = { seite: k.seite, ...p };
    }
  }
  return naechste ?? beste!;
}
