import { beforeEach } from 'vitest';
import { setSprache } from '@/i18n';

/**
 * Die bestehenden Tests prüfen die Oberfläche auf Deutsch (die Texte stammen aus den Specs „Leichter bauen“, „Auswertung“, „Intro“).
 * Vor jedem Test gilt darum Deutsch, ohne etwas im `localStorage` zu hinterlassen (`merken: false`). Wer Englisch oder den Start
 * ohne gespeicherte Wahl prüft, stellt die Sprache selbst um (siehe `src/i18n/i18n.test.tsx`).
 * Ein Test, der den Speicher leert, ändert daran nichts: Die Sprache lebt im Modul, der Schlüssel `decidr_lang` bleibt leer.
 */
beforeEach(() => {
  setSprache('de', { merken: false });
});
