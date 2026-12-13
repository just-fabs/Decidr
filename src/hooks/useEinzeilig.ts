import { useSyncExternalStore } from 'react';

/** Ab dieser Breite steht die Kopfleiste in einer Zeile (SP-2); darunter in zwei festen Zeilen (SP-3, SP-3a). */
const QUERY = '(min-width: 1280px)';

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

function getSnapshot(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches;
}

/**
 * SP-34: Die Tab-Reihenfolge folgt der sichtbaren Reihenfolge. Sprache und Hilfe stehen in einer Zeile ganz rechts (hinter „Speichern“),
 * in zwei Zeilen am Ende von Zeile 1. CSS `order` ändert die Tab-Reihenfolge nicht; darum steht die Reihenfolge im DOM je Breite anders.
 * Die Grenze (1280 px) ist dieselbe wie `min-[1280px]` in den Klassen der Kopfleiste.
 */
export function useEinzeilig(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
