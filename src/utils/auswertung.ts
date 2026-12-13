import type { DecisionNode, DecisionEdge, ProConItem } from '@/types';
import { istPlatzhalter, wurzelId } from '@/utils/baum';
import { tr, zahlText, type Schluessel } from '@/i18n';

export { wurzelId };

/**
 * Auswertung auf einen Blick (Spec AW-14 bis AW-29).
 * Reine Funktionen, nichts davon wird gespeichert.
 * `berechneWertung` ist die einzige Rechenregel; Wege (DecisionEdge, EdgeEditor)
 * und Auswertung benutzen dieselbe Funktion (AW-14, AW-17).
 */

export interface Wertung {
  /** Summe der Gewichte der Argumente dafür */
  pro: number;
  /** Summe der Gewichte der Argumente dagegen */
  con: number;
  /** pro − con */
  gesamt: number;
  /** AW-19: bewertet, wenn pro oder con größer als 0 */
  bewertet: boolean;
}

/** AW-14/15: Summe dafür minus Summe dagegen, jedes Argument zählt, nichts gerundet. */
export function berechneWertung(
  pros: ProConItem[] | undefined,
  cons: ProConItem[] | undefined,
): Wertung {
  const pro = (pros ?? []).reduce((sum, item) => sum + item.weight, 0);
  const con = (cons ?? []).reduce((sum, item) => sum + item.weight, 0);
  return { pro, con, gesamt: pro - con, bewertet: pro > 0 || con > 0 };
}

/** R9-K3, SP-39: Zahlen in der Schreibweise der aktiven Sprache (Deutsch „2,5“, Englisch „2.5“), überall gleich. */
export function zahl(wert: number): string {
  return zahlText(wert);
}

/** AW-17: „+3“, „0“, „-1“ (wie am Weg). */
export function formatWertung(wert: number): string {
  return `${wert > 0 ? '+' : ''}${zahl(wert)}`;
}

export type Marke = 'vorne' | 'gleichstand' | null;

export interface Option {
  edgeId: string;
  zielId: string;
  /** AW-30: Ersatztext „Option ohne Namen“ (in der aktiven Sprache), wenn leer */
  name: string;
  pro: number;
  con: number;
  wertung: number;
  bewertet: boolean;
  marke: Marke;
  /** AW-32: Länge der Teile in Prozent der Spur (0–50) */
  proProzent: number;
  conProzent: number;
}

export type Leertext = 'keine-option' | 'eine-option' | 'zu-wenig-bewertet';

export interface Auswertung {
  frageId: string | null;
  /** Reihenfolge der Liste (AW-20) */
  optionen: Option[];
  /** AW-22: Kante der vorderen Option, sonst null */
  vorneEdgeId: string | null;
  gleichstand: boolean;
  /** AW-26/28; null bei Leertext (AW-24) */
  satz: { kopf: string; zusatz: string } | null;
  /** AW-29; null, wenn es einen Satz gibt */
  leertext: Leertext | null;
}

/** Wörterbuch-Schlüssel der drei Leertexte (AW-29) */
export const LEERTEXT_SCHLUESSEL = {
  'keine-option': 'aw.leer.keine',
  'eine-option': 'aw.leer.eine',
  'zu-wenig-bewertet': 'aw.leer.wenig',
} as const satisfies Record<Leertext, Schluessel>;

/** Der Leertext in der aktiven Sprache */
export function leertextText(art: Leertext): string {
  return tr(LEERTEXT_SCHLUESSEL[art]);
}

/** SP-25: Ersatztexte für leere Inhalte sind Oberfläche, wechseln mit der Sprache und werden nie gespeichert */
export function nameOhne(): string {
  return tr('baum.option.ohne');
}
export function frageOhne(): string {
  return tr('baum.frage.ohne');
}

export function optionName(edge: DecisionEdge): string {
  const name = (edge.data?.label ?? '').trim();
  return name === '' ? nameOhne() : name;
}

export function frageText(node: DecisionNode): string {
  const text = (node.data.question ?? '').trim();
  return text === '' ? frageOhne() : text;
}

/** AW-11: Fragen mit mindestens einer Option in Baum-Reihenfolge (Wurzel zuerst, Tiefe zuerst,
 *  Geschwister in der Reihenfolge von `edges`); dazu `extraId`, falls ohne Option. */
export function fragenListe(
  nodes: DecisionNode[],
  edges: DecisionEdge[],
  extraId?: string | null,
): DecisionNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const sichtbar = new Set<string>();
  const ergebnis: DecisionNode[] = [];

  const besuche = (id: string) => {
    if (sichtbar.has(id)) return;
    sichtbar.add(id);
    const node = byId.get(id);
    const kinder = edges.filter((e) => e.source === id);
    if (node && kinder.length > 0) ergebnis.push(node);
    for (const k of kinder) besuche(k.target);
  };

  const wurzel = wurzelId(nodes, edges);
  if (wurzel) besuche(wurzel);
  // Fragen, die von der Wurzel aus nicht erreichbar sind (kaputte Dateien), nicht verlieren
  for (const n of nodes) {
    if (!edges.some((e) => e.target === n.id)) besuche(n.id);
  }
  if (extraId && !ergebnis.some((n) => n.id === extraId)) {
    const extra = byId.get(extraId);
    if (extra) ergebnis.push(extra);
  }
  return ergebnis;
}

/**
 * AW-9: Welche Frage beim Öffnen ausgewertet wird, in dieser Reihenfolge:
 * gewählte Frage, Ausgangsfrage des gewählten Wegs, zuletzt ausgewertete Frage (wenn es sie noch gibt), Wurzel.
 */
export function startFrageId(args: {
  nodes: DecisionNode[];
  edges: DecisionEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  letzteFrageId: string | null;
}): string | null {
  const { nodes, edges, selectedNodeId, selectedEdgeId, letzteFrageId } = args;
  // LB-20/21: Ein Platzhalter ist noch keine Frage und wird nicht ausgewertet
  const gewaehlt = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : undefined;
  if (gewaehlt && !istPlatzhalter(gewaehlt, nodes, edges)) return gewaehlt.id;
  if (selectedEdgeId) {
    const edge = edges.find((e) => e.id === selectedEdgeId);
    if (edge && nodes.some((n) => n.id === edge.source)) return edge.source;
  }
  if (letzteFrageId && nodes.some((n) => n.id === letzteFrageId)) return letzteFrageId;
  return wurzelId(nodes, edges);
}

/** Die tatsächlich ausgewertete Frage (AW-13: gibt es die gemerkte nicht mehr, gilt die Wurzel). */
export function wirksameFrageId(
  nodes: DecisionNode[],
  edges: DecisionEdge[],
  gemerkteId: string | null,
): string | null {
  if (gemerkteId && nodes.some((n) => n.id === gemerkteId)) return gemerkteId;
  return wurzelId(nodes, edges);
}

/** „A, B und C“ bzw. „A, B, and C“ (Komma vor „and“, US-Stil) */
function namenListe(namen: string[]): string {
  if (namen.length <= 1) return namen.join('');
  return tr('aw.liste.und', { list: namen.slice(0, -1).join(', '), last: namen[namen.length - 1] });
}

/** AW-14 bis AW-29: komplette Auswertung einer Frage. */
export function auswerten(frageId: string | null, edges: DecisionEdge[]): Auswertung {
  const leer: Auswertung = {
    frageId,
    optionen: [],
    vorneEdgeId: null,
    gleichstand: false,
    satz: null,
    leertext: 'keine-option',
  };
  if (!frageId) return leer;

  // AW-16: nur eine Ebene, Reihenfolge von `edges`
  const kanten = edges.filter((e) => e.source === frageId);
  if (kanten.length === 0) return leer;

  const roh = kanten.map((edge) => {
    const w = berechneWertung(edge.data?.pros, edge.data?.cons);
    return { edge, w };
  });

  // AW-20: bewertete nach Wertung absteigend (stabil, bei Gleichheit Reihenfolge in edges), danach nicht bewertete
  const bewertete = roh.filter((r) => r.w.bewertet).sort((a, b) => b.w.gesamt - a.w.gesamt);
  const unbewertete = roh.filter((r) => !r.w.bewertet);
  const sortiert = [...bewertete, ...unbewertete];

  // AW-22/23/24
  let vorneEdgeId: string | null = null;
  let gleichstand = false;
  let spitzenIds = new Set<string>();
  if (bewertete.length >= 2) {
    const hoechste = bewertete[0].w.gesamt;
    const spitze = bewertete.filter((r) => r.w.gesamt === hoechste);
    if (spitze.length === 1) vorneEdgeId = spitze[0].edge.id;
    else {
      gleichstand = true;
      spitzenIds = new Set(spitze.map((r) => r.edge.id));
    }
  }

  // AW-32: M = größte einzelne Summe aller bewerteten Optionen
  const M = bewertete.reduce((m, r) => Math.max(m, r.w.pro, r.w.con), 0);

  const optionen: Option[] = sortiert.map(({ edge, w }) => ({
    edgeId: edge.id,
    zielId: edge.target,
    name: optionName(edge),
    pro: w.pro,
    con: w.con,
    wertung: w.gesamt,
    bewertet: w.bewertet,
    marke:
      edge.id === vorneEdgeId ? 'vorne' : spitzenIds.has(edge.id) ? 'gleichstand' : null,
    proProzent: w.bewertet && M > 0 ? (w.pro / M) * 50 : 0,
    conProzent: w.bewertet && M > 0 ? (w.con / M) * 50 : 0,
  }));

  let satz: Auswertung['satz'] = null;
  let leertext: Leertext | null = null;

  if (vorneEdgeId) {
    // AW-25/26/27
    const vorne = optionen[0];
    const zweite = optionen[1];
    const abstand = vorne.wertung - zweite.wertung;
    const punkte = abstand === 1 ? tr('aw.punkte.eins') : tr('aw.punkte.mehr', { count: abstand });
    satz = {
      kopf: tr('aw.satz.vorne', { first: vorne.name, points: punkte, second: zweite.name }),
      zusatz: abstand <= 2 ? tr('aw.zusatz.knapp') : tr('aw.zusatz.deutlich'),
    };
  } else if (gleichstand) {
    // AW-28
    const spitze = optionen.filter((o) => o.marke === 'gleichstand');
    const wert = formatWertung(spitze[0].wertung);
    satz = {
      kopf:
        spitze.length === 2
          ? tr('aw.satz.gleich.zwei', { first: spitze[0].name, second: spitze[1].name, score: wert })
          : tr('aw.satz.gleich.mehr', { names: namenListe(spitze.map((o) => o.name)), score: wert }),
      zusatz: tr('aw.zusatz.gleich'),
    };
  } else {
    // AW-29
    leertext = kanten.length === 1 ? 'eine-option' : 'zu-wenig-bewertet';
  }

  return { frageId, optionen, vorneEdgeId, gleichstand, satz, leertext };
}

/** AW-35: Kante, die im Baum markiert wird (nur wenn eine Option vorne liegt). */
export function markierterWegId(frageId: string | null, edges: DecisionEdge[]): string | null {
  return auswerten(frageId, edges).vorneEdgeId;
}
