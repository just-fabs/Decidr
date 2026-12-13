/**
 * Merker „Intro gesehen“ (Spec Intro IN-6 bis IN-11).
 * Liegt in `localStorage`, nie im Autosave und nie in einer `.decidr.json` (IN-8).
 */
export const INTRO_SCHLUESSEL = 'decidr_intro_seen';
export const INTRO_VERSION = 1;

/** Fehlt, wenn der Schlüssel fehlt, kein JSON ist oder `version` keine Zahl ≥ 1 ist (IN-6). */
export function introGesehen(): boolean {
  try {
    const roh = localStorage.getItem(INTRO_SCHLUESSEL);
    if (!roh) return false;
    const wert = JSON.parse(roh) as { version?: unknown } | null;
    return typeof wert?.version === 'number' && wert.version >= 1;
  } catch {
    return false;
  }
}

export function merkeIntroGesehen(): void {
  try {
    localStorage.setItem(INTRO_SCHLUESSEL, JSON.stringify({ version: INTRO_VERSION }));
  } catch {
    // localStorage gesperrt oder voll: der Merker gilt dann als fehlend (IN-10)
  }
}
