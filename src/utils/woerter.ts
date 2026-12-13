import type { DecisionEdge, DecisionNode } from '@/types';
import { berechneWertung, formatWertung, frageText, optionName, wurzelId, zahlDe } from '@/utils/auswertung';
import { folgefragenIds, istPlatzhalter } from '@/utils/baum';

export { folgefragenIds };

/**
 * Wörter und kleine reine Helfer der Bedienung (Spec „Leichter bauen“, Abschnitte D, F, G, J).
 * Nichts davon wird gespeichert.
 */

/** LB-34: leicht = 1, mittel = 2, stark = 3. Gespeichert wird weiter die Zahl (LB-93). */
export const GEWICHT_STUFEN = [
  { wert: 1, name: 'leicht' },
  { wert: 2, name: 'mittel' },
  { wert: 3, name: 'stark' },
] as const;

export type GewichtName = (typeof GEWICHT_STUFEN)[number]['name'];

/** Name zum gespeicherten Gewicht; `null` bei jedem anderen Wert (LB-34a: 0, 4, 2,5, fehlt). */
export function gewichtName(weight: unknown): GewichtName | null {
  return GEWICHT_STUFEN.find((s) => s.wert === weight)?.name ?? null;
}

/** LB-34a: Text neben dem Schalter bei einem Wert außerhalb 1 bis 3; sonst `null`. */
export function eigenerWertText(weight: unknown): string | null {
  if (gewichtName(weight) !== null) return null;
  const zahl = typeof weight === 'number' ? weight.toLocaleString('de-DE') : weight;
  return `eigener Wert ${typeof weight === 'number' || typeof weight === 'string' ? zahl : 'fehlt'}`;
}

/** Kürzt auf `max` Zeichen mit „…“ (LB-27). */
export function kuerze(text: string, max = 40): string {
  const t = text.trim();
  return t.length <= max ? t : `${t.slice(0, max).trimEnd()}…`;
}

/** Anzahl der echten Fragen unter den Zielen (Platzhalter zählen nicht, LB-27). */
function echteFragen(ids: string[], nodes: DecisionNode[], edges: DecisionEdge[]): number {
  return ids
    .map((id) => nodes.find((n) => n.id === id))
    .filter((n): n is DecisionNode => !!n && !istPlatzhalter(n, nodes, edges)).length;
}

function mitFolgefragen(titel: string, n: number): string {
  if (n === 0) return `${titel} gelöscht.`;
  return `${titel} und ${n === 1 ? '1 Folgefrage' : `${n} Folgefragen`} gelöscht.`;
}

/** LB-27: Meldung nach „Frage löschen“. Muss vor dem Löschen aufgerufen werden. */
export function meldungFrage(node: DecisionNode, nodes: DecisionNode[], edges: DecisionEdge[]): string {
  const text = (node.data.question ?? '').trim();
  const titel = text === '' ? 'Frage ohne Text' : `Frage „${kuerze(text)}“`;
  return mitFolgefragen(titel, echteFragen(folgefragenIds(node.id, edges), nodes, edges));
}

/** LB-27: Meldung nach „Option löschen“ (die Zielfrage zählt mit, wenn sie kein Platzhalter ist). Vor dem Löschen aufrufen. */
export function meldungOption(edge: DecisionEdge, nodes: DecisionNode[], edges: DecisionEdge[]): string {
  const name = (edge.data?.label ?? '').trim();
  const titel = name === '' ? 'Option ohne Namen' : `Option „${kuerze(name)}“`;
  return mitFolgefragen(titel, echteFragen([edge.target, ...folgefragenIds(edge.target, edges)], nodes, edges));
}

/** LB-68: Zeile unter der Überschrift der Leiste; bei der Wurzel `null`. */
export function bezugFrage(node: DecisionNode, edges: DecisionEdge[]): string | null {
  const eingang = edges.find((e) => e.target === node.id);
  if (!eingang) return null;
  const name = (eingang.data?.label ?? '').trim();
  return name === '' ? 'nach der Option ohne Namen' : `nach der Option „${kuerze(name)}“`;
}

/** LB-68: Bezug einer Option: die Frage, von der sie ausgeht. */
export function bezugOption(edge: DecisionEdge, nodes: DecisionNode[]): string | null {
  const quelle = nodes.find((n) => n.id === edge.source);
  if (!quelle) return null;
  const text = (quelle.data.question ?? '').trim();
  return text === '' ? 'zur Frage ohne Text' : `zur Frage „${kuerze(text)}“`;
}

/** LB-34c: „Wertung dieser Option“, getrennt in Haupt- und Nebenteil. */
export function wertungZeile(edge: DecisionEdge): { haupt: string; neben: string } | null {
  const pros = edge.data?.pros ?? [];
  const cons = edge.data?.cons ?? [];
  if (pros.length === 0 && cons.length === 0) return null;
  const w = berechneWertung(pros, cons);
  return {
    haupt: `Wertung dieser Option: ${formatWertung(w.gesamt)}`,
    neben: `(dafür ${zahlDe(w.pro)}, dagegen ${zahlDe(w.con)})`,
  };
}

export const OHNE_ARGUMENTE =
  'Noch keine Argumente. In der Auswertung zählt die Option erst mit einem Argument.';

/** LB-83: Name einer Frage für Vorlese-Programme. */
export function frageAriaLabel(node: DecisionNode, edges: DecisionEdge[], nodes: DecisionNode[] = []): string {
  if (nodes.length > 0 && istPlatzhalter(node, nodes, edges)) {
    const eingang = edges.find((e) => e.target === node.id);
    return `Folgefrage nach ${eingang ? optionName(eingang) : 'Option ohne Namen'} anlegen`;
  }
  const n = edges.filter((e) => e.source === node.id).length;
  return `Frage: ${frageText(node)}, ${n} ${n === 1 ? 'Option' : 'Optionen'}`;
}

/** LB-83: Name einer Option; ohne Argumente „noch nicht bewertet“. */
export function optionAriaLabel(edge: DecisionEdge): string {
  const w = berechneWertung(edge.data?.pros, edge.data?.cons);
  return `Option: ${optionName(edge)}, ${w.bewertet ? `Wertung ${formatWertung(w.gesamt)}` : 'noch nicht bewertet'}`;
}

/** Wort für Vorlese-Programme statt „node“ (LB-48, LB-83). */
export const ROLLE_FRAGE = 'Frage';
/** Wort für Vorlese-Programme statt „edge“ (LB-48, LB-83). */
export const ROLLE_OPTION = 'Option';
/** R10-K5: „+ Folgefrage“ ist noch keine Frage (LB-21), sondern etwas zum Anklicken. */
export const ROLLE_PLATZHALTER = 'Knopf';

/**
 * LB-83: Anzeige-Kopien der Fragen mit Namen und deutscher Rollenbeschreibung.
 * Nur für React Flow; gespeichert wird weiter das Original ohne diese Felder.
 * R10-S1: Die Markierung im Baum (`selected`) kommt aus der Auswahl im Store, nicht aus dem Innenleben von React Flow.
 */
export function anzeigeNodes(
  nodes: DecisionNode[],
  edges: DecisionEdge[],
  selectedNodeId: string | null = null,
): DecisionNode[] {
  return nodes.map((n) => ({
    ...n,
    selected: n.id === selectedNodeId,
    ariaLabel: frageAriaLabel(n, edges, nodes),
    domAttributes: { 'aria-roledescription': istPlatzhalter(n, nodes, edges) ? ROLLE_PLATZHALTER : ROLLE_FRAGE },
  }));
}

/** LB-83: wie `anzeigeNodes`, für die Optionen. */
export function anzeigeEdges(edges: DecisionEdge[], selectedEdgeId: string | null = null): DecisionEdge[] {
  return edges.map((e) => ({
    ...e,
    selected: e.id === selectedEdgeId,
    ariaLabel: optionAriaLabel(e),
    domAttributes: { 'aria-roledescription': ROLLE_OPTION },
  }));
}

/** LB-50: Farbe der Frage und aller Fragen dahinter setzen; die Wurzel übernimmt immer die
 *  zuletzt gesetzte Farbe (E11). Gibt neue `nodes` zurück. */
export function faerbeMitFolgefragen(
  nodes: DecisionNode[],
  edges: DecisionEdge[],
  id: string,
  colorIndex: number,
): DecisionNode[] {
  const ziele = new Set<string>([id, ...folgefragenIds(id, edges)]);
  const wurzel = wurzelId(nodes, edges);
  if (wurzel) ziele.add(wurzel);
  return nodes.map((n) => (ziele.has(n.id) ? { ...n, data: { ...n.data, colorIndex } } : n));
}

/** Deutsche Beschriftungen von React Flow (LB-83, Wort-Tabelle „Baum“). */
export const ARIA_LABELS = {
  'node.a11yDescription.default': 'Enter wählt die Frage aus.',
  'node.a11yDescription.keyboardDisabled': 'Enter wählt die Frage aus.',
  'node.a11yDescription.ariaLiveMessage': () => 'Frage verschoben.',
  'edge.a11yDescription.default': 'Enter wählt die Option aus.',
  'controls.ariaLabel': 'Ansicht steuern',
  'controls.zoomIn.ariaLabel': 'Vergrößern',
  'controls.zoomOut.ariaLabel': 'Verkleinern',
  'controls.fitView.ariaLabel': 'Ganzen Baum zeigen',
  'controls.interactive.ariaLabel': 'Bewegen und Auswählen sperren',
  'minimap.ariaLabel': 'Übersicht',
  'handle.ariaLabel': 'Anschlusspunkt',
};
