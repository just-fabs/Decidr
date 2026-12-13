import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { de } from './de';
import { en } from './en';

/**
 * E12: Beide Wörterbücher haben jeden Schlüssel (der Typ erzwingt es schon beim Build; hier steht es als Test, damit auch ein
 * Schlüssel mit leerem Wert oder anderen Platzhaltern auffällt), und jeder Schlüssel wird irgendwo benutzt.
 */
const platzhalter = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const schluessel = Object.keys(de) as (keyof typeof de)[];

describe('Wörterbücher de und en', () => {
  it('haben dieselben Schlüssel', () => {
    expect(Object.keys(en).sort()).toEqual([...schluessel].sort());
  });

  it('kein Wert ist leer', () => {
    for (const k of schluessel) {
      expect(de[k].trim(), `de: ${k}`).not.toBe('');
      expect(en[k].trim(), `en: ${k}`).not.toBe('');
    }
  });

  it('jeder Schlüssel hat in beiden Sprachen dieselben Platzhalter', () => {
    for (const k of schluessel) expect(platzhalter(en[k]), `Platzhalter von ${k}`).toEqual(platzhalter(de[k]));
  });

  it('Mehrzahl-Fälle: `.eins` und `.mehr` kommen paarweise vor', () => {
    const eins = schluessel.filter((k) => k.endsWith('.eins')).map((k) => k.slice(0, -5));
    const mehr = schluessel.filter((k) => k.endsWith('.mehr')).map((k) => k.slice(0, -5));
    expect(eins.sort()).toEqual(['a11y.frage', 'aw.punkte', 'meldung.folgefragen']);
    for (const k of eins) expect(mehr).toContain(k);
  });

  it('Englisch ist US-Englisch mit Anführungszeichen “…”, Deutsch hat „…“', () => {
    for (const k of schluessel) {
      expect(en[k], `en: ${k}`).not.toMatch(/[„‚«»]/);
      expect(de[k], `de: ${k}`).not.toMatch(/[”’«»]/);
    }
    expect(en['farbe.grau']).toBe('Gray');
    expect(en['farbe.feld']).toBe('Color');
  });

  it('festgelegte Wörter (Fabian, 13.12.): Compact / Normal / Detailed und Results', () => {
    expect([en['kopf.darstellung.kurz'], en['kopf.darstellung.normal'], en['kopf.darstellung.alles']]).toEqual(['Compact', 'Normal', 'Detailed']);
    expect([en['kopf.auswertung'], en['reiter.auswertung'], en['aw.titel']]).toEqual(['Results', 'Results', 'Results']);
    expect(en['aw.marke.vorne']).toBe('Leading');
  });

  it('jeder Schlüssel kommt im Code vor (außer den Platzhaltern der Mehrzahl und der Farben, die zusammengesetzt werden)', () => {
    const dateien: string[] = [];
    const lies = (ordner: string) => {
      for (const name of readdirSync(ordner)) {
        const pfad = join(ordner, name);
        if (statSync(pfad).isDirectory()) lies(pfad);
        else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) && !/i18n\/(de|en)\.ts$/.test(pfad)) dateien.push(pfad);
      }
    };
    lies(join(process.cwd(), 'src'));
    const code = dateien.map((d) => readFileSync(d, 'utf8')).join('\n');
    // Schlüssel, die nur über ein Muster entstehen: `gewicht.<name>`
    const zusammengesetzt = new Set(['gewicht.leicht', 'gewicht.mittel', 'gewicht.stark']);
    const ungenutzt = schluessel.filter((k) => !zusammengesetzt.has(k) && !code.includes(`'${k}'`));
    expect(ungenutzt).toEqual([]);
  });

  it('Zahl der Schlüssel: 245 (Abschnitte A bis L der Texttabelle: 163 Oberfläche, 82 Rundgang, Hilfe und Beispielbaum)', () => {
    expect(schluessel).toHaveLength(245);
  });
});
