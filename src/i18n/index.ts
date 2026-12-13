import { useCallback, useSyncExternalStore } from 'react';
import { de, type Schluessel } from './de';
import { en } from './en';

/**
 * Sprachumschalter Deutsch/Englisch (E12): zwei flache Wörterbücher, benannte Platzhalter, keine Abhängigkeit.
 *
 * Die aktive Sprache liegt in einem kleinen Modul-Speicher (nicht in einem React-Kontext), weil auch Code ohne React sie
 * braucht: der Store (Vorgabe „Neue Entscheidung“, Meldungen), `auswertung.ts`, `woerter.ts`. Komponenten abonnieren sie
 * mit `useT()`/`useSprache()` und zeichnen bei einem Wechsel neu; ein Provider ist dafür nicht nötig.
 *
 * Gespeichert wird nur im `localStorage` unter `decidr_lang` (SP-20 bis SP-23a), nie im Auto-Save und nie in der Datei.
 */
export type Sprache = 'en' | 'de';
export type { Schluessel };

export const SPRACHE_SCHLUESSEL = 'decidr_lang';
const WOERTERBUECHER: Record<Sprache, Record<Schluessel, string>> = { de, en };
const ZAHLEN: Record<Sprache, string> = { de: 'de-DE', en: 'en-US' };

/** Ein eingesetzter Wert: Text (Nutzerinhalt bleibt, wie er ist), Zahl (im Format der Sprache), Zahl mit Vorzeichen oder ein weiterer Text. */
export type Wert = string | number | Msg | { zahl: number; plus?: boolean };
export type Werte = Record<string, Wert>;

/**
 * Ein Text, der erst bei der Darstellung zusammengesetzt wird (SP-41): Schlüssel und eingesetzte Werte statt des fertigen Satzes.
 * Verlauf, Meldung und Ansage merken sich diese Form, damit sie nach einem Sprachwechsel in der neuen Sprache stehen.
 */
export interface Msg {
  key: Schluessel;
  werte?: Werte;
}

/** SP-20, SP-23: nur `en` und `de` zählen; alles andere und ein nicht lesbarer Speicher gelten als „nicht gesetzt“. */
export function leseGespeicherteSprache(): Sprache | null {
  try {
    const wert = localStorage.getItem(SPRACHE_SCHLUESSEL);
    return wert === 'en' || wert === 'de' ? wert : null;
  } catch {
    return null;
  }
}

function wendeAn(sprache: Sprache): void {
  if (typeof document === 'undefined') return;
  // SP-14: `lang` am <html>; SP-29: der Seitentitel bleibt „Decidr“ (Schlüssel `seite.titel`)
  document.documentElement.lang = sprache;
  document.title = WOERTERBUECHER[sprache]['seite.titel'];
}

let aktuell: Sprache = leseGespeicherteSprache() ?? 'en';
wendeAn(aktuell);
const hoerer = new Set<() => void>();

export function getSprache(): Sprache {
  return aktuell;
}

/**
 * Stellt die Sprache um. `merken: false` schreibt nichts in den Speicher (Tests, Wiederherstellen).
 * Ist der Speicher nicht beschreibbar, gilt die Sprache trotzdem für die laufende Sitzung (SP-23).
 */
export function setSprache(sprache: Sprache, { merken = true }: { merken?: boolean } = {}): void {
  if (merken) {
    try {
      localStorage.setItem(SPRACHE_SCHLUESSEL, sprache);
    } catch {
      /* nicht beschreibbar: nur diese Sitzung */
    }
  }
  if (sprache === aktuell) return;
  aktuell = sprache;
  wendeAn(sprache);
  hoerer.forEach((h) => h());
}

/** Liest die Sprache neu aus dem Speicher (ohne gespeicherte Wahl: Englisch). Für Tests und „Neuladen“ im Test. */
export function ladeSprache(): Sprache {
  setSprache(leseGespeicherteSprache() ?? 'en', { merken: false });
  return aktuell;
}

export function abonniereSprache(h: () => void): () => void {
  hoerer.add(h);
  return () => hoerer.delete(h);
}

export function zahlText(zahl: number, sprache: Sprache = aktuell): string {
  return zahl.toLocaleString(ZAHLEN[sprache]);
}

function istMsg(w: unknown): w is Msg {
  return typeof w === 'object' && w !== null && 'key' in w;
}

/** Setzt einen Text in der Sprache `sprache` zusammen; `{name}` wird durch den benannten Wert ersetzt. */
export function uebersetze(sprache: Sprache, key: Schluessel, werte?: Werte): string {
  const vorlage = WOERTERBUECHER[sprache][key];
  if (!werte) return vorlage;
  return vorlage.replace(/\{(\w+)\}/g, (stelle, name: string) => {
    if (!(name in werte)) return stelle;
    const w = werte[name];
    if (typeof w === 'string') return w;
    if (typeof w === 'number') return zahlText(w, sprache);
    if (istMsg(w)) return uebersetze(sprache, w.key, w.werte);
    return `${w.plus && w.zahl > 0 ? '+' : ''}${zahlText(w.zahl, sprache)}`;
  });
}

/** Text in der gerade aktiven Sprache. Ein `Msg` wird so aufgelöst, wie es gemerkt wurde. */
export function tr(key: Schluessel | Msg, werte?: Werte): string {
  return typeof key === 'string' ? uebersetze(aktuell, key, werte) : uebersetze(aktuell, key.key, key.werte);
}

export type TFunktion = (key: Schluessel | Msg, werte?: Werte) => string;

/** Die aktive Sprache; die Komponente zeichnet bei einem Wechsel neu. */
export function useSprache(): Sprache {
  return useSyncExternalStore(abonniereSprache, getSprache, () => 'en');
}

/** `t(key, werte)` in der aktiven Sprache; die Komponente zeichnet bei einem Wechsel neu. Die Funktion wechselt mit der Sprache (nutzbar als Abhängigkeit). */
export function useT(): TFunktion {
  const sprache = useSprache();
  return useCallback<TFunktion>(
    (key, werte) => (typeof key === 'string' ? uebersetze(sprache, key, werte) : uebersetze(sprache, key.key, key.werte)),
    [sprache],
  );
}
