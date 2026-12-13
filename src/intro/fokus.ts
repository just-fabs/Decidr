import { useCallback, type KeyboardEvent, type RefObject } from 'react';

/** Fokus auf den Hilfe-Knopf (IN-23, IN-45). `nurOhneFokus`: nur, wenn sonst niemand den Fokus hat (z. B. der Erststart). */
export function fokusAufHilfe(nurOhneFokus = false): void {
  requestAnimationFrame(() => {
    const a = document.activeElement;
    if (nurOhneFokus && a && a !== document.body) return;
    document.querySelector<HTMLElement>('[data-intro="hilfe"]')?.focus();
  });
}

/** Tab läuft im Kreis durch die Knöpfe des Fensters (IN-21, IN-45). */
export function useFokusFalle(fenster: RefObject<HTMLElement | null>) {
  return useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Tab') return;
      const knoepfe = [...(fenster.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      if (knoepfe.length === 0) return;
      const erste = knoepfe[0];
      const letzte = knoepfe[knoepfe.length - 1];
      if (e.shiftKey && document.activeElement === erste) {
        e.preventDefault();
        letzte.focus();
      } else if (!e.shiftKey && document.activeElement === letzte) {
        e.preventDefault();
        erste.focus();
      }
    },
    [fenster],
  );
}
