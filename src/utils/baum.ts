import type { DecisionEdge, DecisionNode } from '@/types';
import { de } from '@/i18n/de';
import { en } from '@/i18n/en';

/**
 * Reine Funktionen zur Gestalt des Baums (Spec „Leichter bauen“, Abschnitte B und I).
 * Nichts davon wird gespeichert: Platzhalter und Erststart ergeben sich aus den Daten (LB-90).
 */

/** Alter Standardtext neuer Fragen (LB-11, LB-15). */
export const NEUE_FRAGE_ALT = 'Neue Frage';
/** Alter Standardtext der Wurzel (LB-62). */
export const WURZEL_TEXT_ALT = 'Was ist die grundlegende Frage?';

/**
 * L1, SP-27: Die Vorgabe für den Titel („Neue Entscheidung“ / „New decision“) wird als Wert im Baum gespeichert und gilt dann als
 * Nutzerinhalt. Prüfungen auf die Vorgabe erkennen darum die Fassung BEIDER Sprachen.
 */
export const TITEL_VORGABEN: readonly string[] = [de['kopf.titel.vorgabe'], en['kopf.titel.vorgabe']];

/** Ist `titel` (nach `trim()`) die Vorgabe einer der beiden Sprachen? */
export function istTitelVorgabe(titel: string): boolean {
  return TITEL_VORGABEN.includes(titel.trim());
}

/** AW-9: Wurzel = erste Frage in `nodes` ohne eingehende Option. */
export function wurzelId(nodes: DecisionNode[], edges: DecisionEdge[]): string | null {
  const root = nodes.find((n) => !edges.some((e) => e.target === n.id));
  return root?.id ?? nodes[0]?.id ?? null;
}

/**
 * LB-11: Eine Frage ist ein Platzhalter („+ Folgefrage“), wenn alle vier Bedingungen gelten:
 * (1) nicht die Wurzel, (2) keine Option geht von ihr aus, (3) Bemerkung nach `trim()` leer,
 * (4) Text nach `trim()` leer oder genau „Neue Frage“. `colorIndex` und `position` spielen keine Rolle.
 */
export function istPlatzhalter(
  node: DecisionNode,
  nodes: DecisionNode[],
  edges: DecisionEdge[],
): boolean {
  if (node.id === wurzelId(nodes, edges)) return false;
  if (edges.some((e) => e.source === node.id)) return false;
  if ((node.data?.remark ?? '').trim() !== '') return false;
  const text = node.data?.question ?? '';
  return text.trim() === '' || text === NEUE_FRAGE_ALT;
}

/**
 * LB-62: Genau eine Frage ohne Text (oder mit dem alten Standardtext), ohne Bemerkung, ohne Optionen.
 */
export function istErststart(nodes: DecisionNode[], edges: DecisionEdge[]): boolean {
  if (nodes.length !== 1 || edges.length !== 0) return false;
  const { question, remark } = nodes[0].data ?? {};
  if ((remark ?? '').trim() !== '') return false;
  const text = (question ?? '').trim();
  return text === '' || text === WURZEL_TEXT_ALT;
}

/** Alle Fragen hinter `id` (ohne `id` selbst), ohne Wiederholung. */
export function folgefragenIds(id: string, edges: DecisionEdge[]): string[] {
  const gesehen = new Set<string>([id]);
  const ergebnis: string[] = [];
  const stapel = [id];
  while (stapel.length > 0) {
    const aktuell = stapel.pop()!;
    for (const e of edges) {
      if (e.source === aktuell && !gesehen.has(e.target)) {
        gesehen.add(e.target);
        ergebnis.push(e.target);
        stapel.push(e.target);
      }
    }
  }
  return ergebnis;
}
