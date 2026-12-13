/**
 * Alle Texte von Rundgang, Hilfe und Beispielbaum (Spec „Intro“ IN-53, E13).
 * Flaches Objekt, Schlüssel wie in den Tabellen der Spec. Kein Text steht im JSX.
 * Platzhalter: {n}, {gesamt}. Nur Deutsch; eine zweite Fassung kommt mit E12 daneben.
 */
export const TEXTE = {
  // Rundgang
  'tour.name': 'Rundgang',
  'tour.fortschritt': '{n} von {gesamt}',
  'tour.fortschritt.vorgelesen': 'Schritt {n} von {gesamt}',
  'tour.weiter': 'Weiter',
  'tour.zurueck': 'Zurück',
  'tour.beenden': 'Rundgang beenden',
  'tour.starten': 'Rundgang starten',
  'tour.ueberspringen': 'Überspringen',
  'tour.eigene': 'Eigene Entscheidung beginnen',
  'tour.behalten': 'Beispiel behalten',
  'tour.fertig': 'Fertig',
  'tour.willkommen.titel': 'Willkommen bei Decidr',
  'tour.willkommen.text':
    'Hier schreibst du eine Entscheidung als Baum auf: eine Frage, ihre Optionen und was dafür und dagegen spricht. Wir zeigen es dir an einem Beispiel. Das dauert etwa eine Minute.',
  'tour.frage.titel': 'Die Frage',
  'tour.frage.text':
    'Jede Entscheidung beginnt mit einer Frage. Wähl sie aus, um Text und Bemerkung zu ändern.',
  'tour.option.titel': 'Optionen anlegen',
  'tour.option.text':
    'Mit „+ Option hinzufügen“ legst du eine mögliche Antwort an. Hier gibt es schon drei: ans Meer, in die Berge, zu Hause bleiben.',
  'tour.argumente.titel': 'Dafür und dagegen',
  'tour.argumente.text':
    'Jede Option sammelt Argumente. Jedes wiegt leicht, mittel oder stark. So sieht das bei „Ans Meer“ aus.',
  'tour.wertung.titel': 'Die Wertung',
  'tour.wertung.text':
    'Leicht zählt 1 Punkt, mittel 2, stark 3. Punkte dafür minus Punkte dagegen: „Ans Meer“ hat 5 dafür und 2 dagegen, also +3.',
  'tour.folgefrage.titel': 'Folgefragen',
  'tour.folgefrage.text':
    'Hinter einer Option kann eine weitere Frage stehen. So wird aus einer Frage ein Baum. Wo noch keine steht, siehst du „+ Folgefrage“.',
  'tour.auswertung.titel': 'Die Auswertung',
  'tour.auswertung.text':
    'Hier vergleichst du die Optionen einer Frage. Vorne liegt „Ans Meer“, 2 Punkte vor „In die Berge“.',
  'tour.darstellung.titel': 'Wie viel du siehst',
  'tour.darstellung.text': 'Kurz, Normal oder Alles: So viel zeigt der Baum. Am Inhalt ändert sich nichts.',
  'tour.speichern.titel': 'Gemerkt und gespeichert',
  'tour.speichern.text':
    'Decidr merkt sich deinen Baum in diesem Browser. Mit „Speichern“ bekommst du eine Datei zum Sichern oder Weitergeben, „Laden“ öffnet sie wieder.',
  'tour.ende.titel': 'Jetzt du',
  'tour.ende.text':
    'Diese Erklärung findest du jederzeit unter „Hilfe“. Fang mit deiner eigenen Frage an oder schau dir das Beispiel in Ruhe an.',
  'tour.ende.text.wiederholung':
    'Diese Erklärung findest du jederzeit unter „Hilfe“. Gleich siehst du wieder deinen eigenen Baum.',

  // Hilfe (der Hilfe-Knopf in der Kopfleiste steht seit E12 im Wörterbuch: `hilfe.knopf`, `hilfe.knopf.titel`)
  'hilfe.titel': 'Hilfe',
  'hilfe.schliessen': 'Schließen',
  'hilfe.einleitung': 'So funktioniert Decidr in Kürze.',
  'hilfe.rundgang': 'Rundgang starten',
  'hilfe.rundgang.hinweis':
    'Der Rundgang läuft am Beispiel. Dein Baum bleibt unverändert und ist danach wieder da.',
  'hilfe.frage.titel': 'Frage',
  'hilfe.frage.text':
    'Jede Entscheidung beginnt mit einer Frage. Wähl eine Frage aus, um Text und Bemerkung zu ändern.',
  'hilfe.option.titel': 'Optionen',
  'hilfe.option.text':
    '„+ Option hinzufügen“ unter einer Frage legt eine mögliche Antwort an. Wähl die Option aus, um sie zu benennen und zu begründen.',
  'hilfe.argumente.titel': 'Argumente und Gewicht',
  'hilfe.argumente.text':
    'Sammle in jeder Option Argumente dafür und dagegen. Jedes wiegt leicht (1 Punkt), mittel (2) oder stark (3).',
  'hilfe.wertung.titel': 'Wertung',
  'hilfe.wertung.text': 'Punkte dafür minus Punkte dagegen. Die Zahl steht an der Option im Baum.',
  'hilfe.folgefrage.titel': 'Folgefragen',
  'hilfe.folgefrage.text':
    'Hinter jeder Option kann eine weitere Frage stehen. Mit „+ Folgefrage“ legst du sie an.',
  'hilfe.auswertung.titel': 'Auswertung',
  'hilfe.auswertung.text': 'Vergleicht die Optionen einer Frage und zeigt, welche vorne liegt.',
  'hilfe.auswertung.handy': 'Am Handy findest du sie im Reiter „Auswertung“.',
  'hilfe.darstellung.titel': 'Darstellung',
  'hilfe.darstellung.text':
    'Kurz, Normal oder Alles bestimmt, wie viel der Baum zeigt. Am Inhalt ändert sich nichts.',
  'hilfe.speichern.titel': 'Speichern und Laden',
  'hilfe.speichern.text':
    'Decidr merkt sich deinen Baum automatisch in diesem Browser. „Speichern“ legt eine Datei an, die du sichern oder weitergeben kannst, „Laden“ öffnet sie wieder. Wichtige Entscheidungen speicherst du am besten zusätzlich als Datei.',
  'hilfe.neu.titel': 'Neu anfangen',
  'hilfe.neu.text': '„Neu“ beginnt einen leeren Baum mit der Frage „Worum geht es?“.',
  // IN-47: Abschnitt „Rückgängig“ steht zwischen „Neu“ und „Tastatur“
  'hilfe.rueckgaengig.titel': 'Rückgängig',
  'hilfe.rueckgaengig.text':
    'Fehlgriff? „Rückgängig“ in der Kopfleiste oder Strg+Z nimmt die letzte Änderung zurück.',
  'hilfe.tastatur.titel': 'Tastatur',
  'hilfe.tastatur.text': 'Tab springt von Element zu Element, Enter öffnet es, Esc schließt die Leiste.',

  // Beispielbaum
  'beispiel.titel': 'Beispiel: Sommerurlaub',
  'beispiel.wurzel.frage': 'Wohin fahren wir im Sommerurlaub?',
  'beispiel.wurzel.bemerkung': 'Zwei Wochen im August, zu zweit.',
  'beispiel.meer.name': 'Ans Meer',
  'beispiel.meer.begruendung': 'Wir waren lange nicht mehr am Wasser.',
  'beispiel.meer.dafuer1': 'Baden und ausruhen',
  'beispiel.meer.dafuer2': 'Mit dem Zug erreichbar',
  'beispiel.meer.dagegen1': 'Im August sehr voll',
  'beispiel.berge.name': 'In die Berge',
  'beispiel.berge.dafuer1': 'Wandern',
  'beispiel.berge.dafuer2': 'Angenehm kühl',
  'beispiel.berge.dagegen1': 'Lange Anfahrt mit dem Auto',
  'beispiel.zuhause.name': 'Zu Hause bleiben',
  'beispiel.zuhause.dafuer1': 'Kostet fast nichts',
  'beispiel.zuhause.dagegen1': 'Kaum Abstand vom Alltag',
  'beispiel.zuhause.dagegen2': 'Keine neuen Eindrücke',
  'beispiel.unterkunft.frage': 'Wo übernachten wir am Meer?',
  'beispiel.fewo.name': 'Ferienwohnung',
  'beispiel.fewo.dafuer1': 'Eigene Küche',
  'beispiel.fewo.dagegen1': 'Teurer als Camping',
  'beispiel.camping.name': 'Campingplatz',
  'beispiel.camping.dafuer1': 'Günstig',
  'beispiel.camping.dagegen1': 'Bei Regen ungemütlich',
} as const;

export type TextSchluessel = keyof typeof TEXTE;

/** Setzt {n}, {gesamt} usw. in einen Text ein. */
export function fuelle(text: string, werte: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (voll, name: string) => (name in werte ? String(werte[name]) : voll));
}
