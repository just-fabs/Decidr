import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * E12: Kein deutscher Festtext mehr im Code außerhalb der Wörterbücher. Der Test liest alle Quelldateien unter `src/`
 * (ohne Tests), entfernt Kommentare und prüft jedes Zeichenketten-Literal und jeden JSX-Text auf Umlaute, ß und typische deutsche Wörter.
 * Grenzen: Das ist eine Wortprüfung, keine Sprachprüfung. Ein deutscher Satz ohne Umlaut und ohne ein Wort der Liste rutscht durch.
 */

/** Benannte Ausnahmen mit Grund. */
const AUSNAHMEN: Record<string, string> = {
  'src/intro/texte.ts': 'Teil 2 (E12): Rundgang, Hilfe und Beispielbaum sind noch deutsch; sie wechseln in die Wörterbücher, sobald Teil 2 gebaut ist.',
  'src/utils/baum.ts': 'M der Texttabelle: „Neue Frage“ und „Was ist die grundlegende Frage?“ erkennen nur alte Dateien und bleiben deutsch.',
};

/** Deutsche Wörter ohne Umlaut, die in einem englischen Satz oder im Code nicht vorkommen (ganze Wörter, Groß-/Kleinschreibung beachtet). */
const WORTLISTE = [
  'Neu', 'Laden', 'Speichern', 'Hilfe', 'Frage', 'Fragen', 'Folgefrage', 'Auswertung', 'Titel', 'Darstellung', 'Kurz', 'Alles',
  'Bemerkung', 'Gewicht', 'Farbe', 'Gleichstand', 'Vorne', 'Fertig', 'Weiter', 'Argument', 'Wertung', 'Entscheidung', 'Baum',
  'Rundgang', 'Meldung', 'Ansicht', 'Schreib', 'Warum', 'Optionen', 'dagegen', 'noch', 'nicht', 'keine', 'ohne', 'und',
  'oder', 'der', 'die', 'das', 'ist', 'mit', 'wird', 'eine', 'einen', 'Gib', 'Leg', 'Diese', 'Dieser',
];
const WORT = new RegExp(`(?<![\\p{L}\\-./])(${WORTLISTE.join('|')})(?![\\p{L}\\-./])`, 'u');
const UMLAUT = /[äöüÄÖÜß]/;

/** Entfernt Kommentare und gibt (a) alle Literale und (b) den Rest (für JSX-Text) zurück. */
function zerlege(quelle: string): { literale: { text: string; zeile: number }[]; code: string } {
  const literale: { text: string; zeile: number }[] = [];
  let code = '';
  let i = 0;
  let zeile = 1;
  while (i < quelle.length) {
    const c = quelle[i];
    const n = quelle[i + 1];
    if (c === '/' && n === '/') {
      while (i < quelle.length && quelle[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      const ende = quelle.indexOf('*/', i + 2);
      const stueck = quelle.slice(i, ende < 0 ? quelle.length : ende + 2);
      zeile += (stueck.match(/\n/g) ?? []).length;
      code += '\n'.repeat((stueck.match(/\n/g) ?? []).length);
      i += stueck.length;
    } else if (c === "'" || c === '"' || c === '`') {
      // Regulärer Ausdruck mit Anführungszeichen? Selten; hier nicht berücksichtigt.
      let j = i + 1;
      let text = '';
      while (j < quelle.length && quelle[j] !== c) {
        if (quelle[j] === '\\') {
          text += quelle[j + 1];
          j += 2;
        } else if (c === '`' && quelle[j] === '$' && quelle[j + 1] === '{') {
          // Ausdruck in der Vorlage: eigene Literale darin zählen für sich
          let tiefe = 1;
          let k = j + 2;
          while (k < quelle.length && tiefe > 0) {
            if (quelle[k] === '{') tiefe++;
            else if (quelle[k] === '}') tiefe--;
            k++;
          }
          const innen = zerlege(quelle.slice(j + 2, k - 1));
          for (const l of innen.literale) literale.push({ text: l.text, zeile: zeile + l.zeile - 1 });
          j = k;
        } else {
          if (quelle[j] === '\n') zeile++;
          text += quelle[j++];
        }
      }
      literale.push({ text, zeile });
      code += '""';
      i = j + 1;
    } else {
      if (c === '\n') zeile++;
      code += c;
      i++;
    }
  }
  return { literale, code };
}

function jsxTexte(code: string): { text: string; zeile: number }[] {
  const treffer: { text: string; zeile: number }[] = [];
  for (const m of code.matchAll(/>([^<>{}]+)</g)) {
    const text = m[1].trim();
    if (!/\p{L}/u.test(text)) continue;
    treffer.push({ text, zeile: code.slice(0, m.index).split('\n').length });
  }
  return treffer;
}

/** Schlüssel, Pfade, Klassennamen: ein Wort in Kleinbuchstaben oder mit @ . / am Anfang und ohne Leerzeichen */
const KENNUNG = /^[a-z@./][\w@./:#%-]*$/;

function deutsch(text: string): boolean {
  if (UMLAUT.test(text)) return true;
  if (KENNUNG.test(text)) return false;
  return WORT.test(text);
}

function quelldateien(): string[] {
  const dateien: string[] = [];
  const lies = (ordner: string) => {
    for (const name of readdirSync(ordner)) {
      const pfad = join(ordner, name);
      if (statSync(pfad).isDirectory()) {
        if (name !== '__fixtures__') lies(pfad);
      } else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) && name !== 'test-setup.ts') dateien.push(pfad);
    }
  };
  lies(join(process.cwd(), 'src'));
  return dateien;
}

describe('Keine deutschen Festtexte außerhalb der Wörterbücher (E12)', () => {
  it('Quelldateien unter src/, außer den Wörterbüchern und den benannten Ausnahmen', () => {
    const funde: string[] = [];
    for (const datei of quelldateien()) {
      const rel = relative(process.cwd(), datei);
      if (/^src\/i18n\/(de|en)\.ts$/.test(rel) || rel in AUSNAHMEN) continue;
      const { literale, code } = zerlege(readFileSync(datei, 'utf8'));
      for (const l of [...literale, ...jsxTexte(code)]) {
        if (deutsch(l.text)) funde.push(`${rel}:${l.zeile}: ${l.text.slice(0, 70).replace(/\s+/g, ' ')}`);
      }
    }
    expect(funde).toEqual([]);
  });

  it('die Ausnahmen gibt es noch und enthalten wirklich deutschen Text (sonst fallen sie aus der Liste)', () => {
    for (const rel of Object.keys(AUSNAHMEN)) {
      const { literale } = zerlege(readFileSync(join(process.cwd(), rel), 'utf8'));
      expect(literale.some((l) => deutsch(l.text)), rel).toBe(true);
    }
  });

  it('die Prüfung selbst erkennt deutsche Texte (Gegenprobe)', () => {
    const probe = `const a = <p>Option hinzufügen</p>; const b = 'Frage ohne Text'; const c = "Speichern"; // Kommentar mit Umlaut ä
      /* Blockkommentar: Rückgängig */ const d = \`Neuer Baum\`; const e = 'Add option'; const f = <b>Undo</b>;`;
    const { literale, code } = zerlege(probe);
    const gefunden = [...literale, ...jsxTexte(code)].filter((l) => deutsch(l.text)).map((l) => l.text);
    expect(gefunden.sort()).toEqual(['Frage ohne Text', 'Neuer Baum', 'Option hinzufügen', 'Speichern'].sort());
  });
});
