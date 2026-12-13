import type { TFunktion } from '@/i18n';

/**
 * Tastenkürzel von Rückgängig, Wiederholen, Entf/Rücktaste (LB-32, LB-45): reine Entscheidungen über einen Tastendruck.
 * Die Verdrahtung mit dem Store steht in `hooks/useTastenkuerzel.ts`.
 */

export function istMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
}

/** Name der Tastenkürzel „Rückgängig“ in der aktiven Sprache: am Mac ⌘Z, sonst Strg+Z bzw. Ctrl+Z. Gleicher Wert an den Knöpfen, in Hilfe und Rundgang (Lücke 6). */
export function kuerzelRueckgaengig(t: TFunktion): string {
  return istMac() ? '⌘Z' : t('taste.rueckgaengig');
}

/** Ein Ziel, in dem man Text eingibt: dort gehören Entf und Rücktaste dem Feld (LB-32). */
export function istTextFeld(ziel: EventTarget | null): boolean {
  const el = ziel as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea' || tag === 'select') return true;
  if (tag === 'input') {
    const art = (el as HTMLInputElement).type;
    // Knöpfe, Häkchen und Ähnliches nehmen keinen Text auf
    return !['button', 'checkbox', 'radio', 'submit', 'reset', 'range', 'color', 'file', 'image'].includes(art);
  }
  return el.isContentEditable === true || el.getAttribute?.('role') === 'textbox';
}

export type Taste = 'rueckgaengig' | 'wiederholen' | 'loeschen' | null;

/**
 * Was ein Tastendruck bedeutet (LB-32, LB-45):
 * Strg+Z bzw. ⌘Z = Rückgängig; Strg+Umschalt+Z, Strg+Y bzw. ⌘⇧Z = Wiederholen; Entf/Rücktaste = Löschen.
 * Während einer laufenden Texteingabe mit Eingabehilfe (Tottasten, IME) gilt nichts (L3): Das sagt jedes Ereignis selbst.
 */
export function tasteVon(
  e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'isComposing' | 'keyCode' | 'target'>,
): Taste {
  if (e.isComposing || e.keyCode === 229) return null;
  const befehl = e.ctrlKey || e.metaKey;
  const key = (e.key ?? '').toLowerCase();
  if (befehl && !e.altKey) {
    if (key === 'z') return e.shiftKey ? 'wiederholen' : 'rueckgaengig';
    if (key === 'y' && !e.shiftKey) return 'wiederholen';
    return null;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !befehl && !e.altKey && !e.shiftKey && !istTextFeld(e.target)) {
    return 'loeschen';
  }
  return null;
}
