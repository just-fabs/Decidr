import type { TextSchluessel } from './texte';
import { BSP } from './beispiel';

/** Ein Schritt des Rundgangs (Spec Intro, Tabelle „Schritte“, IN-12). */
export interface Schritt {
  titel: TextSchluessel;
  text: TextSchluessel;
  /** CSS-Auswahl des markierten Elements; `null` = keine Markierung, Karte mittig */
  ziel: string | null;
  /** Ziel liegt in der Baumfläche und wird bei Bedarf in die Sicht verschoben (IN-16) */
  imBaum?: boolean;
  /** Ziel liegt in der Kopfleiste: Karte darunter, rechtsbündig (IN-27) */
  imKopf?: boolean;
}

const knoten = (id: string) => `.react-flow__node[data-id="${id}"]`;

export const SCHRITTE: readonly Schritt[] = [
  { titel: 'tour.willkommen.titel', text: 'tour.willkommen.text', ziel: null },
  { titel: 'tour.frage.titel', text: 'tour.frage.text', ziel: knoten(BSP.wurzel), imBaum: true },
  {
    titel: 'tour.option.titel',
    text: 'tour.option.text',
    ziel: `${knoten(BSP.wurzel)} .lb-optionknopf`,
    imBaum: true,
  },
  { titel: 'tour.argumente.titel', text: 'tour.argumente.text', ziel: '[data-intro="argumente"]' },
  {
    titel: 'tour.wertung.titel',
    text: 'tour.wertung.text',
    ziel: `.react-flow__edge[data-id="${BSP.optMeer}"] [data-optionlabel]`,
    imBaum: true,
  },
  { titel: 'tour.folgefrage.titel', text: 'tour.folgefrage.text', ziel: knoten(BSP.meer), imBaum: true },
  { titel: 'tour.auswertung.titel', text: 'tour.auswertung.text', ziel: '[data-intro="auswertung"]' },
  { titel: 'tour.darstellung.titel', text: 'tour.darstellung.text', ziel: '[data-intro="darstellung"]', imKopf: true },
  { titel: 'tour.speichern.titel', text: 'tour.speichern.text', ziel: '[data-intro="speichern"]', imKopf: true },
  { titel: 'tour.ende.titel', text: 'tour.ende.text', ziel: '[data-intro="hilfe"]', imKopf: true },
];

export const SCHRITT_ANZAHL = SCHRITTE.length;
