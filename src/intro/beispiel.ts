import type { DecisionEdge, DecisionFileSchema, DecisionNode, ProConItem } from '@/types';
import { getSprache, uebersetze, type Schluessel, type Sprache } from '@/i18n';

/**
 * Beispielbaum „Wohin fahren wir im Sommerurlaub?“ (Spec Intro IN-30 bis IN-35).
 * Fest vergebene IDs, damit der Rundgang seine Ziele findet. Alle Positionen {0,0}:
 * das Layout macht das bestehende Auto-Layout der Canvas. Kein `colorIndex` (IN-32).
 * Je Sprache eine Fassung (E12, SP-28): gleiche IDs, Gewichte und Reihenfolge, nur die Texte kommen aus dem Wörterbuch.
 */
export const BSP = {
  wurzel: 'bsp-wurzel',
  meer: 'bsp-meer',
  bergeZiel: 'bsp-berge-ziel',
  zuhauseZiel: 'bsp-zuhause-ziel',
  fewoZiel: 'bsp-fewo-ziel',
  campingZiel: 'bsp-camping-ziel',
  optMeer: 'bsp-o-meer',
  optBerge: 'bsp-o-berge',
  optZuhause: 'bsp-o-zuhause',
  optFewo: 'bsp-o-fewo',
  optCamping: 'bsp-o-camping',
} as const;

const frage = (id: string, question: string, remark = ''): DecisionNode => ({
  id,
  type: 'decision',
  position: { x: 0, y: 0 },
  data: { question, remark },
});

let argumentNr = 0;
const arg = (text: string, weight: number): ProConItem => ({ id: `bsp-a${++argumentNr}`, text, weight });

function option(
  id: string,
  source: string,
  target: string,
  label: string,
  reasoning: string,
  pros: ProConItem[],
  cons: ProConItem[],
): DecisionEdge {
  return { id, source, target, type: 'decision', data: { label, reasoning, pros, cons } };
}

function baueBeispiel(sprache: Sprache): DecisionFileSchema {
  argumentNr = 0;
  const T = (key: Schluessel) => uebersetze(sprache, key);
  // Reihenfolge der Argument-IDs: Option für Option, dafür vor dagegen
  const edges: DecisionEdge[] = [
    option(BSP.optMeer, BSP.wurzel, BSP.meer, T('beispiel.meer.name'), T('beispiel.meer.begruendung'),
      [arg(T('beispiel.meer.dafuer1'), 3), arg(T('beispiel.meer.dafuer2'), 2)],
      [arg(T('beispiel.meer.dagegen1'), 2)]),
    option(BSP.optBerge, BSP.wurzel, BSP.bergeZiel, T('beispiel.berge.name'), '',
      [arg(T('beispiel.berge.dafuer1'), 2), arg(T('beispiel.berge.dafuer2'), 1)],
      [arg(T('beispiel.berge.dagegen1'), 2)]),
    option(BSP.optZuhause, BSP.wurzel, BSP.zuhauseZiel, T('beispiel.zuhause.name'), '',
      [arg(T('beispiel.zuhause.dafuer1'), 3)],
      [arg(T('beispiel.zuhause.dagegen1'), 3), arg(T('beispiel.zuhause.dagegen2'), 1)]),
    option(BSP.optFewo, BSP.meer, BSP.fewoZiel, T('beispiel.fewo.name'), '',
      [arg(T('beispiel.fewo.dafuer1'), 2)],
      [arg(T('beispiel.fewo.dagegen1'), 1)]),
    option(BSP.optCamping, BSP.meer, BSP.campingZiel, T('beispiel.camping.name'), '',
      [arg(T('beispiel.camping.dafuer1'), 2)],
      [arg(T('beispiel.camping.dagegen1'), 2)]),
  ];
  return {
    version: 1,
    title: T('beispiel.titel'),
    createdAt: '',
    updatedAt: '',
    nodes: [
      frage(BSP.wurzel, T('beispiel.wurzel.frage'), T('beispiel.wurzel.bemerkung')),
      frage(BSP.meer, T('beispiel.unterkunft.frage')),
      frage(BSP.bergeZiel, ''),
      frage(BSP.zuhauseZiel, ''),
      frage(BSP.fewoZiel, ''),
      frage(BSP.campingZiel, ''),
    ],
    edges,
  };
}

/** Die beiden Fassungen als Konstanten (getrennt von der Ladelogik, E13). */
export const BEISPIEL_DE: DecisionFileSchema = baueBeispiel('de');
export const BEISPIEL_EN: DecisionFileSchema = baueBeispiel('en');
export const BEISPIELE: Record<Sprache, DecisionFileSchema> = { de: BEISPIEL_DE, en: BEISPIEL_EN };

/** Frische Kopie zum Laden über `loadTree`, standardmäßig in der aktiven Sprache (SP-28); `createdAt`/`updatedAt` = jetzt (IN-31). */
export function beispielZumLaden(vorlage: DecisionFileSchema = BEISPIELE[getSprache()]): DecisionFileSchema {
  const jetzt = new Date().toISOString();
  return { ...structuredClone(vorlage), createdAt: jetzt, updatedAt: jetzt };
}
