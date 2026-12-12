import type { DecisionEdge, DecisionNode } from '@/types';

/**
 * Verlauf für Rückgängig und Wiederholen (Spec „Leichter bauen“, Abschnitt E, LB-35 bis LB-42).
 * Reine Logik ohne React und ohne Store: Schnappschüsse von `{ title, nodes, edges }`, kein Änderungsprotokoll (L2).
 * Der Verlauf lebt nur im Speicher (LB-42) und kommt nie in die Datei oder den Auto-Save.
 */

/** LB-37: Der Verlauf hält die letzten 50 Schritte; beim 51. fällt der älteste weg. */
export const MAX_SCHRITTE = 50;

/** LB-35: Namen der Schritte (Knopf-Titel und Ansage). */
export const SCHRITT = {
  optionAngelegt: 'Option angelegt',
  optionGeloescht: 'Option gelöscht',
  frageGeloescht: 'Frage gelöscht',
  titelGeaendert: 'Titel geändert',
  frageGeaendert: 'Frage geändert',
  bemerkungGeaendert: 'Bemerkung geändert',
  nameGeaendert: 'Name geändert',
  begruendungGeaendert: 'Begründung geändert',
  argumentGeaendert: 'Argument geändert',
  argumentAngelegt: 'Argument angelegt',
  argumentEntfernt: 'Argument entfernt',
  gewichtGeaendert: 'Gewicht geändert',
  farbeGeaendert: 'Farbe geändert',
  verschoben: 'Verschoben',
  frageAngelegt: 'Frage angelegt',
  dateiGeladen: 'Datei geladen',
  neuBegonnen: 'Neu begonnen',
} as const;

/** Was in der Datei steht (ohne Messwerte und Auswahl, L2). */
export interface Schnappschuss {
  title: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
}

export interface Schritt {
  name: string;
  davor: Schnappschuss;
  danach: Schnappschuss;
  /** Stand von `Verlauf.epoche`, als der Schritt entstand (siehe `neueAnsicht`) */
  epoche: number;
}

export interface Verlauf {
  /** älteste zuerst, der neueste Schritt steht hinten */
  zurueck: Schritt[];
  /** der als Nächstes wiederholbare Schritt steht hinten */
  vor: Schritt[];
  /** Schlüssel des Feldes, das gerade geändert wird (LB-35: ein Schritt je Feld); sonst `null` */
  offen: string | null;
  /** zählt hoch, wenn sich die Darstellung ändert und der Baum dadurch neu angeordnet wird */
  epoche: number;
}

export function leererVerlauf(): Verlauf {
  return { zurueck: [], vor: [], offen: null, epoche: 0 };
}

/** Felder, die React Flow selbst anlegt: Messwerte und Auswahl gehören nicht in den Verlauf. */
const FLUECHTIG = ['measured', 'width', 'height', 'selected', 'dragging', 'resizing', 'ariaLabel', 'domAttributes'];

function ohneFluechtiges<T extends object>(eintrag: T): T {
  const kopie = { ...eintrag } as Record<string, unknown>;
  for (const key of FLUECHTIG) delete kopie[key];
  return kopie as T;
}

/** Nimmt den Stand für den Verlauf auf: nur, was auch in die Datei geht. */
export function schnappschuss(stand: { title: string; nodes: DecisionNode[]; edges: DecisionEdge[] }): Schnappschuss {
  return {
    title: stand.title,
    nodes: stand.nodes.map(ohneFluechtiges),
    edges: stand.edges.map(ohneFluechtiges),
  };
}

/**
 * Der Stand ohne Plätze: Lage der Fragen und Versatz der Beschriftungen. Zwei Stände, die sich nur darin unterscheiden,
 * unterscheiden sich nur durch Ziehen (R15-M1).
 */
export function ohnePlaetze(s: Schnappschuss): Schnappschuss {
  return {
    title: s.title,
    nodes: s.nodes.map((n) => ({ ...n, position: { x: 0, y: 0 } })),
    edges: s.edges.map((e) => {
      if (!e.data) return e;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { labelOffsetX, labelOffsetY, ...rest } = e.data;
      return { ...e, data: rest as typeof e.data };
    }),
  };
}

export function gleicherStand(a: Schnappschuss, b: Schnappschuss): boolean {
  if (a === b) return true;
  return JSON.stringify(a) === JSON.stringify(b);
}

function begrenze(schritte: Schritt[]): Schritt[] {
  return schritte.length > MAX_SCHRITTE ? schritte.slice(schritte.length - MAX_SCHRITTE) : schritte;
}

/**
 * Schließt das Feld, das gerade geändert wird (Fokus verloren, anderer Schritt, Rückgängig).
 * Ein Feld, das am Ende wieder den Text von vorher hat, hinterlässt keinen Schritt.
 */
export function schliesse(verlauf: Verlauf): Verlauf {
  if (verlauf.offen === null) return verlauf;
  const letzter = verlauf.zurueck[verlauf.zurueck.length - 1];
  const leer = !!letzter && gleicherStand(letzter.davor, letzter.danach);
  return { ...verlauf, offen: null, zurueck: leer ? verlauf.zurueck.slice(0, -1) : verlauf.zurueck };
}

/** Ein Schritt mit einem Klick, einer Eingabe oder einem Befehl (LB-35). Ohne Änderung entsteht kein Schritt. */
export function buche(
  verlauf: Verlauf,
  name: string,
  davor: Schnappschuss,
  danach: Schnappschuss,
  epoche: number = verlauf.epoche,
): Verlauf {
  if (gleicherStand(davor, danach)) return verlauf;
  const geschlossen = schliesse(verlauf);
  return {
    ...geschlossen,
    // LB-38: Nach einer neuen Änderung ist Wiederholen leer
    vor: [],
    zurueck: begrenze([...geschlossen.zurueck, { name, davor, danach, epoche }]),
  };
}

/** Beschreibt einen Schritt: ohne `feld` ein einzelner Schritt, mit `feld` eine Eingabe in ein Textfeld (LB-35). */
export interface Schrittart {
  name: string;
  /** Schlüssel des Textfeldes innerhalb seiner Frage oder Option */
  feld?: string;
}

/**
 * Eine Eingabe in ein Textfeld (LB-35): Vom ersten Tastendruck bis `schliesse` ist es ein Schritt je Feld.
 * `davor` ist der Stand vor dieser Eingabe; beim ersten Tastendruck wird er festgehalten, danach nur `danach` nachgeführt.
 */
export function bucheText(
  verlauf: Verlauf,
  schluessel: string,
  name: string,
  davor: Schnappschuss,
  danach: Schnappschuss,
  epoche: number = verlauf.epoche,
): Verlauf {
  const letzter = verlauf.zurueck[verlauf.zurueck.length - 1];
  if (verlauf.offen === schluessel && letzter) {
    const aktualisiert = { ...letzter, danach };
    return { ...verlauf, zurueck: [...verlauf.zurueck.slice(0, -1), aktualisiert] };
  }
  if (gleicherStand(davor, danach)) return schliesse(verlauf);
  const geschlossen = schliesse(verlauf);
  return {
    ...geschlossen,
    offen: schluessel,
    vor: [],
    zurueck: begrenze([...geschlossen.zurueck, { name, davor, danach, epoche }]),
  };
}

export interface Umkehr {
  verlauf: Verlauf;
  /** der Stand, der jetzt gezeigt wird */
  stand: Schnappschuss;
  /** Name des zurückgenommenen bzw. wiederholten Schritts (für die Ansage, LB-86) */
  name: string;
  /** Der Schritt entstand in einer anderen Darstellung: der Baum muss neu angeordnet werden */
  neuAnordnen: boolean;
}

/** LB-38, LB-40: stellt den Stand vor dem neuesten Schritt her. Ein offenes Feld gilt vorher als abgeschlossen. */
export function rueckgaengig(verlauf: Verlauf): Umkehr | null {
  const zu = schliesse(verlauf);
  const schritt = zu.zurueck[zu.zurueck.length - 1];
  if (!schritt) return null;
  return {
    verlauf: { ...zu, zurueck: zu.zurueck.slice(0, -1), vor: [...zu.vor, schritt] },
    stand: schritt.davor,
    name: schritt.name,
    neuAnordnen: schritt.epoche !== zu.epoche,
  };
}

/** LB-38: stellt den Stand nach dem zuletzt zurückgenommenen Schritt wieder her. */
export function wiederhole(verlauf: Verlauf): Umkehr | null {
  const zu = schliesse(verlauf);
  const schritt = zu.vor[zu.vor.length - 1];
  if (!schritt) return null;
  return {
    verlauf: { ...zu, vor: zu.vor.slice(0, -1), zurueck: begrenze([...zu.zurueck, schritt]) },
    stand: schritt.danach,
    name: schritt.name,
    neuAnordnen: schritt.epoche !== zu.epoche,
  };
}

/** Die Darstellung hat sich geändert (der Baum wurde neu angeordnet, ohne Schritt, LB-36). */
export function neueAnsicht(verlauf: Verlauf): Verlauf {
  return { ...verlauf, epoche: verlauf.epoche + 1 };
}
