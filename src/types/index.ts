import type { Node, Edge } from '@xyflow/react';
import type { Msg, Schluessel } from '@/i18n';
import type { Schrittart, Verlauf } from '@/utils/verlauf';

export type ViewMode = 'simple' | 'normal' | 'detailed';

/** Meldung nach dem Löschen oder nach „Neu“ (LB-27, LB-46) */
export interface Meldung {
  /** zählt hoch: eine neue Meldung ersetzt die alte, auch bei gleichem Text (LB-31) */
  nr: number;
  /** Schlüssel und Werte statt des fertigen Satzes: Der Text steht nach einem Sprachwechsel in der neuen Sprache (SP-41) */
  msg: Msg;
  art: 'geloescht' | 'neu';
  /** Wohin der Fokus geht, wenn die Meldung mit Esc geschlossen wird (LB-87) */
  ziel: { typ: 'frage' | 'option'; id: string } | null;
}

export interface ProConItem {
  id: string;
  text: string;
  weight: number; // 1-3
}

export interface DecisionNodeData {
  question: string;
  remark: string;
  colorIndex?: number;
  [key: string]: unknown;
}

/**
 * LB-53 (F1 = A): Farben der Frage. `schluessel`: Name der Farbe im Wörterbuch (E12). `colorIndex` 0 bis 3 bleibt wie in jeder alten Datei;
 * nur die Werte ändern sich. Was früher Blau war (Index 1), wird als Hellgrau gezeigt.
 * `feld`: Farbfeld im Editor, `flaeche`: Fläche der Karte, `linie`: Linie des Wegs.
 */
export const NODE_COLORS = [
  {
    schluessel: 'farbe.grau' satisfies Schluessel,
    bg: 'bg-[#262626]',
    headerRoot: 'bg-neutral-500/20',
    headerChild: 'bg-neutral-700/30',
    border: 'border-neutral-600/50',
    swatch: 'bg-[#737373]',
    feld: '#737373',
    flaeche: '#262626',
    linie: '#737373',
  },
  {
    schluessel: 'farbe.hellgrau' satisfies Schluessel,
    bg: 'bg-[#3a3a3a]',
    headerRoot: 'bg-neutral-300/15',
    headerChild: 'bg-neutral-300/10',
    border: 'border-neutral-400/50',
    swatch: 'bg-[#a3a3a3]',
    feld: '#a3a3a3',
    flaeche: '#3a3a3a',
    linie: '#a3a3a3',
  },
  {
    schluessel: 'farbe.gruen' satisfies Schluessel,
    bg: 'bg-[#064e3b]',
    headerRoot: 'bg-emerald-500/20',
    headerChild: 'bg-emerald-700/30',
    border: 'border-emerald-600/50',
    swatch: 'bg-[#10b981]',
    feld: '#10b981',
    flaeche: '#064e3b',
    linie: '#10b981',
  },
  {
    schluessel: 'farbe.gelb' satisfies Schluessel,
    bg: 'bg-[#78350f]',
    headerRoot: 'bg-amber-500/20',
    headerChild: 'bg-amber-700/30',
    border: 'border-amber-600/50',
    swatch: 'bg-[#f59e0b]',
    feld: '#f59e0b',
    flaeche: '#78350f',
    linie: '#f59e0b',
  },
] as const;

export const NODE_COLOR_COUNT = NODE_COLORS.length;

/**
 * Zeile der Farbtabelle zu einem gespeicherten `colorIndex`. Alles außer einer ganzen Zahl
 * von 0 bis 3 (negativ, Kommazahl, Text, fehlt, `NaN`) zeigt die Standardfarbe (Grau).
 * Es wird nur angezeigt; der gespeicherte Wert bleibt, wie er ist (LB-92).
 */
export function farbeVon(colorIndex: unknown): (typeof NODE_COLORS)[number] {
  return typeof colorIndex === 'number' &&
    Number.isInteger(colorIndex) &&
    colorIndex >= 0 &&
    colorIndex < NODE_COLOR_COUNT
    ? NODE_COLORS[colorIndex]
    : NODE_COLORS[0];
}

/** Position von `farbeVon` in `NODE_COLORS` (für die Auswahl im Farbfeld). */
export function farbIndexVon(colorIndex: unknown): number {
  return NODE_COLORS.indexOf(farbeVon(colorIndex));
}

export interface DecisionEdgeData {
  label: string;
  reasoning: string;
  pros: ProConItem[];
  cons: ProConItem[];
  labelOffsetX?: number;
  labelOffsetY?: number;
  [key: string]: unknown;
}

export type DecisionNode = Node<DecisionNodeData, 'decision'>;
export type DecisionEdge = Edge<DecisionEdgeData>;

export interface DecisionFileSchema {
  version: 1;
  title: string;
  createdAt: string;
  updatedAt: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
}

export type AuswertungReiter = 'baum' | 'auswertung';

export interface DecisionStore {
  // Data
  title: string;
  nodes: DecisionNode[];
  edges: DecisionEdge[];
  viewMode: ViewMode;

  // Selection
  selectedNodeId: string | null;
  selectedEdgeId: string | null;

  // Auswertung (nur Anzeige-Zustand, nie in Datei oder Auto-Save: AW-8, AW-59)
  auswertungOffen: boolean;
  /** zuletzt ausgewertete Frage; gibt es sie nicht mehr, gilt die Wurzel (AW-13) */
  auswertungFrageId: string | null;
  /** gewählter Reiter am Handy (AW-42 bis AW-45) */
  reiter: AuswertungReiter;

  // Anzeige-Zustand der Bedienung (nie in Datei oder Auto-Save, LB-90)
  /** Wer als Nächstes den Fokus bekommen soll: das erste Feld der Leiste oder „+ Option hinzufügen“ der Frage */
  fokus: { id: string; ziel: 'feld' | 'optionKnopf' } | null;
  /** zählt hoch, wenn der Baum ganz gezeigt werden soll: Laden, Neu, Verlassen des Erststarts (L4) */
  einpassen: number;
  /** Option, die nach dem Anlegen sichtbar sein soll (LB-8) */
  zeigeOption: string | null;
  /** LB-74: von welcher Frage aus die gewählte Option angelegt wurde */
  optionAngelegtVon: { edgeId: string; frageId: string } | null;

  // Rückgängig und Wiederholen (LB-35 bis LB-42): nur im Speicher, nie in Datei oder Auto-Save
  verlauf: Verlauf;
  /** Ein Ziehen mit der Maus läuft (Frage oder Beschriftung): Rückgängig und Wiederholen sind gesperrt (R15-M1) */
  zieht: boolean;
  /** Meldung unten nach dem Löschen und nach „Neu“ (LB-26 bis LB-31, LB-46); höchstens eine */
  meldung: Meldung | null;
  /** Text für den Statusbereich der Vorlese-Programme (LB-86), als Schlüssel und Werte (SP-41); `nr` zählt hoch, damit auch gleiche Texte neu gelten */
  ansage: { msg: Msg | null; nr: number };
  /** zählt hoch, wenn der Baum nach Rückgängig/Wiederholen neu angeordnet werden muss (andere Darstellung als beim Schritt) */
  neuAnordnen: number;

  // Actions - Tree
  setTitle: (title: string) => void;
  setViewMode: (mode: ViewMode) => void;

  // Actions - Nodes
  addNode: (parentNodeId: string | null, edgeLabel?: string) => string;
  /** Ohne `art` gilt: Frage und Bemerkung sind Texteingaben (ein Schritt je Feld), alles andere ändert ohne Schritt */
  updateNode: (id: string, data: Partial<DecisionNodeData>, art?: Schrittart) => void;
  /** LB-3: legt eine Option mit Platzhalter an und wählt sie */
  addOption: (frageId: string) => { edgeId: string; nodeId: string };
  /** LB-22: löscht die Option, ihr Ziel und alles dahinter */
  deleteOption: (edgeId: string) => void;
  /** LB-23: löscht die Frage und alles dahinter; die Frage bleibt als Platzhalter */
  deleteQuestion: (nodeId: string) => void;
  /** LB-50: Farbe der Frage und aller Fragen dahinter; ein Schritt „Farbe geändert“ */
  faerbe: (nodeId: string, index: number) => void;
  /** Roh, ohne Schritt: React Flow und das automatische Anordnen (LB-36) */
  setNodes: (nodes: DecisionNode[]) => void;

  // Actions - Edges
  /** Ohne `art` gilt: Name und Begründung sind Texteingaben, Beschriftung ziehen ändert ohne Schritt */
  updateEdge: (id: string, data: Partial<DecisionEdgeData>, art?: Schrittart) => void;
  setEdges: (edges: DecisionEdge[]) => void;

  // Actions - Selection
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  clearSelection: () => void;

  // Actions - Auswertung
  oeffneAuswertung: () => void;
  schliesseAuswertung: () => void;
  setAuswertungFrage: (id: string) => void;
  waehleReiter: (reiter: AuswertungReiter) => void;
  /** AW-49: Fensterbreite über 768 px gewechselt */
  passeReiterAn: () => void;

  // Actions - File
  /** Roh: setzt zurück, ohne Schritt und Meldung */
  newTree: () => void;
  /** LB-46: „Neu“ ohne Nachfrage, ein Schritt, Meldung „Neuer Baum begonnen.“ */
  neuBeginnen: () => void;
  /** Roh: setzt eine Datei oder die Browser-Sicherung ein, ohne Schritt */
  loadTree: (file: DecisionFileSchema) => void;
  /** LB-47: Datei laden ist ein Schritt, ohne Meldung */
  ladeDatei: (file: DecisionFileSchema) => void;
  /** LB-38: `true`, wenn es etwas zurückzunehmen gab */
  rueckgaengig: () => boolean;
  wiederholen: () => boolean;
  /** Ein Textfeld hat den Fokus verloren: die Eingabe ist ein abgeschlossener Schritt */
  schliesseTextschritt: () => void;
  /** Ein Ziehen mit der Maus beginnt bzw. endet (Frage oder Beschriftung): ein Schritt „Verschoben“ */
  beginneZiehen: () => void;
  beendeZiehen: () => void;
  schliesseMeldung: () => void;
  /** SP-37: Der Statusbereich liest nach dem Sprachwechsel „Language: English“ bzw. „Sprache: Deutsch“ vor */
  sageSprache: () => void;
  /** Leert den Verlauf (Grundzustand, Tests) */
  leereVerlauf: () => void;
  /** LB-64: erster Start, Text wird zur Wurzelfrage; `false` bei leerem Text */
  legeFrageAn: (text: string) => boolean;
  fordereFokus: (id: string, ziel?: 'feld' | 'optionKnopf') => void;
  fokusErledigt: () => void;
  sichtErledigt: () => void;
  toFileSchema: () => DecisionFileSchema;
}
