import type { DecisionEdge, DecisionNode } from '@/types';
import { berechneWertung, formatWertung, frageText, nameOhne, optionName, wurzelId, zahl } from '@/utils/auswertung';
import { tr, type Msg, type Schluessel } from '@/i18n';
import { folgefragenIds, istPlatzhalter } from '@/utils/baum';

export { folgefragenIds };

/**
 * Wörter und kleine reine Helfer der Bedienung (Spec „Leichter bauen“, Abschnitte D, F, G, J).
 * Nichts davon wird gespeichert.
 */

/** LB-34: leicht = 1, mittel = 2, stark = 3. Gespeichert wird weiter die Zahl (LB-93). `name` ist der Schlüssel der Stufe; der Text steht im Wörterbuch (`gewicht.<name>`). */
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

/** Der Text einer Gewichtsstufe in der aktiven Sprache („leicht“ / „light“) */
export function gewichtText(name: GewichtName): string {
  return tr(`gewicht.${name}`);
}

/** LB-34a: Text neben dem Schalter bei einem Wert außerhalb 1 bis 3; sonst `null`. */
export function eigenerWertText(weight: unknown): string | null {
  if (gewichtName(weight) !== null) return null;
  if (typeof weight === 'number') return tr('gewicht.eigener', { value: weight });
  if (typeof weight === 'string') return tr('gewicht.eigener', { value: weight });
  return tr('gewicht.eigener.fehlt');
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

/** SP-41: Die Meldung ist ein Schlüssel mit Werten, kein fertiger Satz; der Text entsteht bei jeder Darstellung neu. */
function mitFolgefragen(titel: Msg, n: number): Msg {
  if (n === 0) return { key: 'meldung.geloescht', werte: { subject: titel } };
  const folge: Msg = n === 1 ? { key: 'meldung.folgefragen.eins' } : { key: 'meldung.folgefragen.mehr', werte: { count: n } };
  return { key: 'meldung.geloescht.folge', werte: { subject: titel, followups: folge } };
}

/** LB-27: Meldung nach „Frage löschen“. Muss vor dem Löschen aufgerufen werden. */
export function meldungFrage(node: DecisionNode, nodes: DecisionNode[], edges: DecisionEdge[]): Msg {
  const text = (node.data.question ?? '').trim();
  const titel: Msg = text === '' ? { key: 'meldung.frage.ohne' } : { key: 'meldung.frage', werte: { text: kuerze(text) } };
  return mitFolgefragen(titel, echteFragen(folgefragenIds(node.id, edges), nodes, edges));
}

/** LB-27: Meldung nach „Option löschen“ (die Zielfrage zählt mit, wenn sie kein Platzhalter ist). Vor dem Löschen aufrufen. */
export function meldungOption(edge: DecisionEdge, nodes: DecisionNode[], edges: DecisionEdge[]): Msg {
  const name = (edge.data?.label ?? '').trim();
  const titel: Msg = name === '' ? { key: 'meldung.option.ohne' } : { key: 'meldung.option', werte: { name: kuerze(name) } };
  return mitFolgefragen(titel, echteFragen([edge.target, ...folgefragenIds(edge.target, edges)], nodes, edges));
}

/** LB-68: Zeile unter der Überschrift der Leiste; bei der Wurzel `null`. */
export function bezugFrage(node: DecisionNode, edges: DecisionEdge[]): string | null {
  const eingang = edges.find((e) => e.target === node.id);
  if (!eingang) return null;
  const name = (eingang.data?.label ?? '').trim();
  return name === '' ? tr('leiste.bezug.frage.ohne') : tr('leiste.bezug.frage', { name: kuerze(name) });
}

/** LB-68: Bezug einer Option: die Frage, von der sie ausgeht. */
export function bezugOption(edge: DecisionEdge, nodes: DecisionNode[]): string | null {
  const quelle = nodes.find((n) => n.id === edge.source);
  if (!quelle) return null;
  const text = (quelle.data.question ?? '').trim();
  return text === '' ? tr('leiste.bezug.option.ohne') : tr('leiste.bezug.option', { text: kuerze(text) });
}

/** LB-34c: „Wertung dieser Option“, getrennt in Haupt- und Nebenteil. */
export function wertungZeile(edge: DecisionEdge): { haupt: string; neben: string } | null {
  const pros = edge.data?.pros ?? [];
  const cons = edge.data?.cons ?? [];
  if (pros.length === 0 && cons.length === 0) return null;
  const w = berechneWertung(pros, cons);
  return {
    haupt: tr('option.wertung', { score: formatWertung(w.gesamt) }),
    neben: tr('option.wertung.teile', { for: zahl(w.pro), against: zahl(w.con) }),
  };
}

/** Text, solange eine Option noch kein Argument hat (in der aktiven Sprache) */
export function ohneArgumenteText(): string {
  return tr('option.ohne.argumente');
}

/** LB-83: Name einer Frage für Vorlese-Programme. */
export function frageAriaLabel(node: DecisionNode, edges: DecisionEdge[], nodes: DecisionNode[] = []): string {
  if (nodes.length > 0 && istPlatzhalter(node, nodes, edges)) {
    const eingang = edges.find((e) => e.target === node.id);
    return tr('a11y.platzhalter', { option: eingang ? optionName(eingang) : nameOhne() });
  }
  const n = edges.filter((e) => e.source === node.id).length;
  return n === 1 ? tr('a11y.frage.eins', { text: frageText(node) }) : tr('a11y.frage.mehr', { text: frageText(node), count: n });
}

/** LB-83: Name einer Option; ohne Argumente „noch nicht bewertet“. */
export function optionAriaLabel(edge: DecisionEdge): string {
  const w = berechneWertung(edge.data?.pros, edge.data?.cons);
  return w.bewertet
    ? tr('a11y.option', { name: optionName(edge), score: formatWertung(w.gesamt) })
    : tr('a11y.option.offen', { name: optionName(edge) });
}

/** Wörterbuch-Schlüssel der Rollenwörter für Vorlese-Programme statt „node“ und „edge“ (LB-48, LB-83). */
export const ROLLE_FRAGE: Schluessel = 'rolle.frage';
export const ROLLE_OPTION: Schluessel = 'rolle.option';
/** R10-K5: „+ Folgefrage“ ist noch keine Frage (LB-21), sondern etwas zum Anklicken. */
export const ROLLE_PLATZHALTER: Schluessel = 'rolle.platzhalter';

/**
 * LB-83: Anzeige-Kopien der Fragen mit Namen und Rollenbeschreibung in der aktiven Sprache.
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
    domAttributes: { 'aria-roledescription': tr(istPlatzhalter(n, nodes, edges) ? ROLLE_PLATZHALTER : ROLLE_FRAGE) },
  }));
}

/** LB-83: wie `anzeigeNodes`, für die Optionen. */
export function anzeigeEdges(edges: DecisionEdge[], selectedEdgeId: string | null = null): DecisionEdge[] {
  return edges.map((e) => ({
    ...e,
    selected: e.id === selectedEdgeId,
    ariaLabel: optionAriaLabel(e),
    domAttributes: { 'aria-roledescription': tr(ROLLE_OPTION) },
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

/** Beschriftungen von React Flow in der aktiven Sprache (LB-83, Wort-Tabelle „Baum“). */
export function ariaLabels() {
  return {
    'node.a11yDescription.default': tr('rf.frage.beschreibung'),
    'node.a11yDescription.keyboardDisabled': tr('rf.frage.beschreibung'),
    'node.a11yDescription.ariaLiveMessage': () => tr('rf.frage.verschoben'),
    'edge.a11yDescription.default': tr('rf.option.beschreibung'),
    'controls.ariaLabel': tr('rf.steuerung'),
    'controls.zoomIn.ariaLabel': tr('rf.vergroessern'),
    'controls.zoomOut.ariaLabel': tr('rf.verkleinern'),
    'controls.fitView.ariaLabel': tr('rf.einpassen'),
    'controls.interactive.ariaLabel': tr('rf.sperren'),
    'minimap.ariaLabel': tr('rf.uebersicht'),
    'handle.ariaLabel': tr('rf.anschluss'),
  };
}
