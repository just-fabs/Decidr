import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from '@/App';
import { useDecisionStore } from '@/store/useDecisionStore';
import { useRundgang } from '@/intro/useRundgang';
import { merkeIntroGesehen } from '@/intro/merker';
import { autoSave } from '@/utils/localStorage';
import { auswerten, formatWertung } from '@/utils/auswertung';
import { anzeigeEdges, anzeigeNodes, eigenerWertText, meldungFrage, meldungOption } from '@/utils/woerter';
import { istTitelVorgabe } from '@/utils/baum';
import { SPRACHE_SCHLUESSEL, getSprache, ladeSprache, leseGespeicherteSprache, setSprache, tr, type Sprache } from '@/i18n';
import type { DecisionEdge, DecisionNode } from '@/types';

/**
 * E12, Teil 1: die Mechanik des Sprachumschalters. Standard Englisch, Wechsel ohne Neuladen, Wahl überlebt das Neuladen,
 * ungültiger Wert, Sprache nie in Auto-Save und Datei, Nutzertexte bleiben, Verlauf/Meldung/Ansage wechseln mit (SP-41),
 * Erststart in beiden Sprachen (L1), Sätze der Auswertung mit Einzahl und Mehrzahl, Tab-Reihenfolge (SP-34).
 * Die Breiten und das Aussehen der Kopfleiste prüft der Browser-Beleg (jsdom kennt kein CSS).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();

function matchMediaMit(handy: boolean, breit: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: (handy && query.includes('max-width: 767px')) || (breit && query.includes('min-width: 1280px')),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

beforeAll(() => {
  class RO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as Record<string, unknown>).ResizeObserver = RO;
  (globalThis as Record<string, unknown>).DOMMatrixReadOnly = class {
    m22 = 1;
  };
});

beforeEach(() => {
  localStorage.clear();
  matchMediaMit(false, true);
  merkeIntroGesehen();
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  s().clearSelection();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  useRundgang.setState({ aktiv: false, hilfeOffen: false });
});

const zeige = () => act(() => root.render(<App />));
const warte = (ms = 60) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const taste = (el: Element, key: string) => act(() => void el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
const knopfSprache = () => host.querySelector<HTMLButtonElement>('header button[data-sprache]')!;
const status = () => host.querySelector('[role="status"]')!.textContent!.trim();
const kopf = (aktion: string) => host.querySelector<HTMLButtonElement>(`header button[data-aktion="${aktion}"]`)!;
const verlaufKnopf = (art: 'rueckgaengig' | 'wiederholen') => host.querySelector<HTMLButtonElement>(`header button[data-verlauf="${art}"]`)!;

/** Wurzel „Wo hosten?“, Optionen „Tailnet“ (Folgefrage „Welche Adresse?“) und „Netlify“ */
function baum() {
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: 'Wo hosten?' });
  const a = s().addOption(wurzel);
  s().updateEdge(a.edgeId, { label: 'Tailnet' });
  s().updateNode(a.nodeId, { question: 'Welche Adresse?' });
  const b = s().addOption(wurzel);
  s().updateEdge(b.edgeId, { label: 'Netlify' });
  s().clearSelection();
  s().fokusErledigt();
  s().sichtErledigt();
  s().leereVerlauf();
  return { wurzel, a, b };
}

describe('Standard und Speicher (SP-20 bis SP-23)', () => {
  it('ohne gespeicherte Wahl ist die Sprache Englisch; beim Start wird nichts geschrieben', () => {
    ladeSprache();
    expect(getSprache()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBeNull();
  });

  it('die Sprache des Browsers spielt keine Rolle', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE', 'de']);
    expect(ladeSprache()).toBe('en');
  });

  it('die Oberfläche ist beim ersten Besuch englisch, auch die Vorgabe für den Titel', async () => {
    ladeSprache();
    s().newTree();
    zeige();
    await warte();
    expect(s().title).toBe('New decision');
    expect(kopf('neu').getAttribute('aria-label')).toBe('New');
    expect(kopf('speichern').textContent).toContain('Save');
    expect(host.querySelector('header input')!.getAttribute('placeholder')).toBe('Decision title');
  });

  it('der Wechsel schreibt `en` bzw. `de` in den Speicher; ohne Klick bleibt der Schlüssel leer', () => {
    ladeSprache();
    expect(leseGespeicherteSprache()).toBeNull();
    setSprache('de');
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe('de');
    setSprache('en');
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe('en');
  });

  it('die Wahl überlebt das Neuladen: beim Start des Moduls gilt die gespeicherte Sprache (lang am <html> gleich mit)', async () => {
    setSprache('de');
    setSprache('en', { merken: false }); // „Neuladen“: die Sitzung vergisst alles, nur der Speicher bleibt
    expect(ladeSprache()).toBe('de');
    expect(document.documentElement.lang).toBe('de');
    // echtes Neuladen: das Modul frisch einlesen
    vi.resetModules();
    document.documentElement.lang = 'en';
    const neu = await import('@/i18n');
    expect(neu.getSprache()).toBe('de');
    expect(document.documentElement.lang).toBe('de');
    expect(neu.tr('kopf.neu')).toBe('Neu');
  });

  it.each(['fr', 'EN', 'De', '', 'null', '{"lang":"de"}', 'en '])('ungültiger gespeicherter Wert %j zählt als „nicht gesetzt“: Englisch, keine Fehlermeldung', (wert) => {
    localStorage.setItem(SPRACHE_SCHLUESSEL, wert);
    expect(leseGespeicherteSprache()).toBeNull();
    expect(ladeSprache()).toBe('en');
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe(wert); // nichts überschrieben
    setSprache('de');
    expect(getSprache()).toBe('de');
  });

  it('Speicher nicht lesbar oder nicht beschreibbar: Englisch, der Wechsel geht trotzdem für die Sitzung', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    expect(ladeSprache()).toBe('en');
    expect(() => setSprache('de')).not.toThrow();
    expect(getSprache()).toBe('de');
    expect(document.documentElement.lang).toBe('de');
    expect(tr('kopf.speichern')).toBe('Speichern');
  });

  it('SP-29: der Seitentitel bleibt „Decidr“ in beiden Sprachen', () => {
    setSprache('en');
    expect(document.title).toBe('Decidr');
    setSprache('de');
    expect(document.title).toBe('Decidr');
  });
});

describe('Der Umschalter (SP-1 bis SP-14, SP-35 bis SP-37)', () => {
  it('es gibt genau einen, in der Kopfleiste; er ist ein Knopf mit zwei Kürzeln EN DE, die aria-hidden sind, ohne aria-pressed', async () => {
    ladeSprache();
    zeige();
    await warte();
    expect(host.querySelectorAll('[data-sprache]')).toHaveLength(1);
    const k = knopfSprache();
    expect(k.closest('header')).not.toBeNull();
    expect(k.tagName).toBe('BUTTON');
    expect(k.getAttribute('type')).toBe('button');
    expect(k.hasAttribute('aria-pressed')).toBe(false);
    const kuerzel = [...k.querySelectorAll('span')];
    expect(kuerzel.map((x) => x.textContent)).toEqual(['EN', 'DE']);
    expect(kuerzel.every((x) => x.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('Name und Tooltip nennen das Ziel, in der aktiven Sprache (SP-11, SP-35)', async () => {
    ladeSprache();
    zeige();
    await warte();
    expect(knopfSprache().getAttribute('aria-label')).toBe('Language: English (EN). Switch to German (DE)');
    expect(knopfSprache().getAttribute('title')).toBe('Switch to German');
    klick(knopfSprache());
    expect(knopfSprache().getAttribute('aria-label')).toBe('Sprache: Deutsch (DE). Zu Englisch wechseln (EN)');
    expect(knopfSprache().getAttribute('title')).toBe('Zu Englisch wechseln');
  });

  it('ein Klick wechselt sofort ohne Neuladen: Kopfleiste, lang, Speicher, Ansage; der Fokus bleibt auf dem Knopf', async () => {
    ladeSprache();
    zeige();
    await warte();
    const k = knopfSprache();
    act(() => k.focus());
    expect(kopf('neu').getAttribute('aria-label')).toBe('New');
    klick(k);
    expect(knopfSprache()).toBe(k); // derselbe Knopf, nicht neu eingesetzt
    expect(document.activeElement).toBe(k);
    expect(kopf('neu').getAttribute('aria-label')).toBe('Neu');
    expect(host.querySelector('header [data-intro="darstellung"]')!.getAttribute('aria-label')).toBe('Darstellung');
    expect(document.documentElement.lang).toBe('de');
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe('de');
    expect(status()).toBe('Sprache: Deutsch');
    klick(k);
    expect(kopf('neu').getAttribute('aria-label')).toBe('New');
    expect(document.documentElement.lang).toBe('en');
    expect(status()).toBe('Language: English');
  });

  it('beide Ansagen hintereinander werden neu gelesen (Zähler zählt hoch)', async () => {
    ladeSprache();
    zeige();
    await warte();
    const nr = s().ansage.nr;
    klick(knopfSprache());
    klick(knopfSprache());
    expect(s().ansage.nr).toBe(nr + 2);
  });

  it('SP-17: der Wechsel ist kein Schritt; Strg+Z macht ihn nicht rückgängig', async () => {
    ladeSprache();
    baum();
    zeige();
    await warte();
    klick(knopfSprache());
    expect(s().verlauf.zurueck).toHaveLength(0);
    expect(verlaufKnopf('rueckgaengig').disabled).toBe(true);
    act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })));
    expect(getSprache()).toBe('de');
  });

  it('SP-16: eine angefangene Eingabe im Erststart bleibt beim Wechsel erhalten', async () => {
    ladeSprache();
    zeige();
    await warte();
    const feld = host.querySelector<HTMLInputElement>('input[type="text"]:not(header input)')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(feld, 'Welches Auto kaufe ich?');
      feld.dispatchEvent(new Event('input', { bubbles: true }));
    });
    klick(knopfSprache());
    const danach = host.querySelector<HTMLInputElement>('input[type="text"]:not(header input)')!;
    expect(danach).toBe(feld);
    expect(danach.value).toBe('Welches Auto kaufe ich?');
    expect(danach.placeholder).toBe('Zum Beispiel: Welches Auto kaufe ich?');
  });
});

describe('Nutzerinhalte bleiben, Datei und Auto-Save kennen die Sprache nicht (SP-23a, SP-26)', () => {
  const inhalt = () => {
    const f = s().toFileSchema();
    return JSON.stringify({ version: f.version, title: f.title, nodes: f.nodes, edges: f.edges });
  };

  it('Titel, Frage, Option, Begründung und Argumente bleiben beim Wechsel unverändert', async () => {
    ladeSprache();
    const { a } = baum();
    s().setTitle('Mein Urlaub');
    s().updateEdge(a.edgeId, { reasoning: 'Weil ich es will', pros: [{ id: 'p1', text: 'Schön', weight: 3 }], cons: [] });
    zeige();
    await warte();
    const davor = inhalt();
    klick(knopfSprache());
    await warte();
    expect(inhalt()).toBe(davor);
    expect(host.querySelector<HTMLInputElement>('header input')!.value).toBe('Mein Urlaub');
    expect(host.querySelector('header input')!.getAttribute('placeholder')).toBe('Titel der Entscheidung');
    // Leiste „Option“ offen: Werte bleiben, Beschriftungen wechseln
    act(() => s().selectEdge(a.edgeId));
    await warte();
    expect(host.querySelector<HTMLInputElement>('aside input')!.value).toBe('Tailnet');
    expect(host.querySelector('aside')!.textContent).toContain('Name der Option');
    klick(knopfSprache());
    await warte();
    expect(host.querySelector<HTMLInputElement>('aside input')!.value).toBe('Tailnet');
    expect(host.querySelector('aside')!.textContent).toContain('Option name');
    expect(host.querySelector('aside')!.textContent).toContain('Why this option?');
    expect(inhalt()).toBe(davor);
    expect(s().selectedEdgeId).toBe(a.edgeId); // SP-15: Auswahl, offene Leiste bleiben
  });

  it('SP-27: ein einmal gespeicherter Titel „Neue Entscheidung“ bleibt beim Wechsel, neue Vorgaben kommen in der aktiven Sprache', () => {
    setSprache('de');
    s().newTree();
    expect(s().title).toBe('Neue Entscheidung');
    setSprache('en');
    expect(s().title).toBe('Neue Entscheidung');
    s().newTree();
    expect(s().title).toBe('New decision');
  });

  it('die Sprache steht weder in der Datei noch im Auto-Save', () => {
    setSprache('en');
    baum();
    const en = s().toFileSchema();
    autoSave(en);
    const gespeichertEn = localStorage.getItem('decidr_autosave')!;
    setSprache('de');
    const de = s().toFileSchema();
    autoSave(de);
    const gespeichertDe = localStorage.getItem('decidr_autosave')!;
    expect(Object.keys(en).sort()).toEqual(['createdAt', 'edges', 'nodes', 'title', 'updatedAt', 'version']);
    expect(Object.keys(JSON.parse(gespeichertDe)).sort()).toEqual(Object.keys(en).sort());
    const ohneZeit = (x: object) => JSON.stringify({ ...x, createdAt: '', updatedAt: '' });
    expect(ohneZeit(de)).toBe(ohneZeit(en));
    expect(gespeichertDe.replace(/"(created|updated)At":"[^"]*"/g, '')).toBe(gespeichertEn.replace(/"(created|updated)At":"[^"]*"/g, ''));
    expect(gespeichertDe).not.toMatch(/decidr_lang|"lang"|"sprache"|"language"/i);
    // der Speicher enthält die Sprache unter eigenem Schlüssel, sonst nirgends
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe('de');
  });

  it('Laden einer Datei und „Neu“ ändern die Sprache nicht; eine Datei mit fremdem `lang` setzt nichts', () => {
    setSprache('de');
    baum();
    const fremd = { ...s().toFileSchema(), lang: 'en', language: 'en', sprache: 'en' } as never;
    s().ladeDatei(fremd);
    expect(getSprache()).toBe('de');
    s().neuBeginnen();
    expect(getSprache()).toBe('de');
    expect(JSON.stringify(s().toFileSchema())).not.toMatch(/"lang"|"sprache"|"language"/);
  });
});

describe('SP-41: Verlauf, Meldung und Ansage merken Schlüssel, nicht Sätze', () => {
  it('Option löschen, sofort umschalten: Meldung, Knopf-Titel und Ansage stehen in der neuen Sprache; Rückgängig wirkt wie vorher', async () => {
    setSprache('de');
    const { b } = baum();
    zeige();
    await warte();
    act(() => s().deleteOption(b.edgeId));
    await warte();
    const nr = s().meldung!.nr;
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Option „Netlify“ gelöscht.');
    expect(verlaufKnopf('rueckgaengig').getAttribute('title')).toBe('Rückgängig: Option gelöscht (Strg+Z)');
    klick(knopfSprache()); // → Englisch
    await warte();
    expect(s().meldung!.nr).toBe(nr); // SP-18: dieselbe Meldung, ihre Zeit läuft weiter
    const meldung = host.querySelector<HTMLElement>('[data-meldung]')!;
    expect(meldung.textContent).toContain('Option “Netlify” deleted.');
    expect(meldung.getAttribute('aria-label')).toBe('Notification');
    expect(meldung.querySelector('button')!.textContent).toBe('Undo');
    expect(verlaufKnopf('rueckgaengig').getAttribute('title')).toBe('Undo: Option deleted (Ctrl+Z)');
    expect(verlaufKnopf('rueckgaengig').getAttribute('aria-label')).toBe('Undo: Option deleted');
    // „Rückgängig“ in der Meldung wirkt wie vorher; die Ansage kommt in der aktiven Sprache
    klick(meldung.querySelector('button')!);
    await warte();
    expect(s().edges.some((e) => e.id === b.edgeId)).toBe(true);
    expect(status()).toBe('Undo: Option deleted');
    expect(verlaufKnopf('wiederholen').getAttribute('title')).toBe('Redo: Option deleted (Ctrl+Shift+Z)');
    klick(knopfSprache()); // → Deutsch
    expect(verlaufKnopf('wiederholen').getAttribute('title')).toBe('Wiederholen: Option gelöscht (Strg+Umschalt+Z)');
  });

  it('die Ansage steht im Speicher als Schlüssel mit Werten; ein Sprachwechsel danach setzt sie in der neuen Sprache zusammen', async () => {
    setSprache('en');
    const { wurzel } = baum();
    zeige();
    await warte();
    act(() => void s().addOption(wurzel));
    expect(status()).toBe('Option added');
    expect(s().ansage.msg).toEqual({ key: 'schritt.optionAngelegt' });
    act(() => void s().rueckgaengig());
    expect(status()).toBe('Undo: Option added');
    expect(s().ansage.msg).toEqual({ key: 'ansage.rueckgaengig', werte: { step: { key: 'schritt.optionAngelegt' } } });
    expect(tr(s().ansage.msg!)).toBe('Undo: Option added');
    setSprache('de');
    expect(tr(s().ansage.msg!)).toBe('Rückgängig: Option angelegt');
  });

  it('der Verlauf hält Schlüssel der Schritte, keinen Text', () => {
    setSprache('en');
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().setTitle('x');
    s().schliesseTextschritt();
    expect(s().verlauf.zurueck.map((x) => x.name)).toEqual(['schritt.optionAngelegt', 'schritt.titelGeaendert']);
    setSprache('de');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Option angelegt', 'Titel geändert']);
  });

  it('Meldung nach „Neu“ wechselt mit', async () => {
    setSprache('de');
    baum();
    zeige();
    await warte();
    act(() => s().neuBeginnen());
    expect(host.querySelector('[data-meldung="neu"]')!.textContent).toContain('Neuer Baum begonnen.');
    klick(knopfSprache()); // → en
    expect(host.querySelector('[data-meldung="neu"]')!.textContent).toContain('New tree started.');
    expect(status()).toBe('Language: English');
  });

  it('Meldungen nach Löschen in beiden Sprachen, auch Einzahl und Mehrzahl der Folgefragen', () => {
    const nodes = [
      { id: 'r', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Wo?', remark: '' } },
      { id: 'a', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Welche Adresse?', remark: '' } },
      { id: 'b', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Noch tiefer?', remark: '' } },
      { id: 'c', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Ganz tief?', remark: '' } },
      { id: 'p', type: 'decision', position: { x: 0, y: 0 }, data: { question: '', remark: '' } },
    ] as DecisionNode[];
    const kante = (id: string, source: string, target: string, label: string) =>
      ({ id, source, target, type: 'decision', data: { label, reasoning: '', pros: [], cons: [] } }) as DecisionEdge;
    const edges = [kante('e1', 'r', 'a', 'Tailnet'), kante('e2', 'a', 'b', 'Caddy'), kante('e3', 'b', 'c', ''), kante('e4', 'r', 'p', '')];
    const faelle: [Sprache, string, string, string][] = [
      ['de', 'Frage „Welche Adresse?“ und 2 Folgefragen gelöscht.', 'Option „Tailnet“ und 3 Folgefragen gelöscht.', 'Option ohne Namen gelöscht.'], // e4 führt zu einem Platzhalter: zählt nicht
      ['en', 'Question “Welche Adresse?” and 2 follow-up questions deleted.', 'Option “Tailnet” and 3 follow-up questions deleted.', 'Unnamed option deleted.'],
    ];
    for (const [sprache, frage, option, ohne] of faelle) {
      setSprache(sprache);
      expect(tr(meldungFrage(nodes[1], nodes, edges))).toBe(frage);
      expect(tr(meldungOption(edges[0], nodes, edges))).toBe(option);
      expect(tr(meldungOption(edges[3], nodes, edges))).toBe(ohne);
    }
    setSprache('en');
    expect(tr(meldungFrage(nodes[2], nodes, edges))).toBe('Question “Noch tiefer?” and 1 follow-up question deleted.');
    expect(tr(meldungFrage({ ...nodes[3], data: { question: '', remark: '' } }, nodes, edges))).toBe('Untitled question deleted.');
  });
});

describe('SP-42: der Fokus nach „Neu“ liegt in beiden Sprachen auf dem Knopf „Neu“/„New“', () => {
  it.each<Sprache>(['de', 'en'])('Sprache %s: Esc in der Meldung nach „Neu“ fokussiert den Neu-Knopf der Kopfleiste', async (sprache) => {
    setSprache(sprache);
    baum();
    zeige();
    await warte();
    act(() => s().neuBeginnen());
    const meldung = host.querySelector<HTMLElement>('[data-meldung="neu"]')!;
    taste(meldung, 'Escape');
    await warte(120);
    expect(s().meldung).toBeNull();
    expect(document.activeElement).toBe(kopf('neu'));
    expect(kopf('neu').getAttribute('aria-label')).toBe(sprache === 'de' ? 'Neu' : 'New');
  });
});

describe('L1: die Vorgabe „Neue Entscheidung“ / „New decision“ wird in beiden Sprachen erkannt', () => {
  it.each(['Neue Entscheidung', 'New decision', '  New decision '])('istTitelVorgabe(%j)', (titel) => {
    expect(istTitelVorgabe(titel)).toBe(true);
  });
  it('ein eigener Titel ist keine Vorgabe', () => {
    expect(istTitelVorgabe('Mein Urlaub')).toBe(false);
    expect(istTitelVorgabe('New decisions')).toBe(false);
  });

  it.each<[Sprache, string]>([
    ['de', 'Neue Entscheidung'],
    ['de', 'New decision'],
    ['en', 'Neue Entscheidung'],
    ['en', 'New decision'],
  ])('Erststart (LB-64), aktive Sprache %s, gespeicherter Titel %j: der Titel wird durch die Frage ersetzt', (sprache, titel) => {
    setSprache(sprache);
    s().newTree();
    s().setTitle(titel);
    s().leereVerlauf();
    expect(s().legeFrageAn('Wohin fahren wir?')).toBe(true);
    expect(s().title).toBe('Wohin fahren wir?');
  });

  it('ein eigener Titel bleibt beim Anlegen der ersten Frage', () => {
    setSprache('en');
    s().newTree();
    s().setTitle('Mein Titel');
    expect(s().legeFrageAn('Wohin?')).toBe(true);
    expect(s().title).toBe('Mein Titel');
  });

  it.each<[Sprache, string]>([
    ['de', 'Neue Entscheidung'],
    ['de', 'New decision'],
    ['en', 'Neue Entscheidung'],
    ['en', 'New decision'],
  ])('„Neu“ auf einem leeren Baum (LB-46, R15-K5), aktive Sprache %s, Titel %j: kein Schritt, keine Meldung', (sprache, titel) => {
    setSprache(sprache);
    s().newTree();
    s().setTitle(titel);
    s().leereVerlauf();
    s().neuBeginnen();
    expect(s().meldung).toBeNull();
    expect(s().verlauf.zurueck).toHaveLength(0);
  });

  it('„Neu“ auf einem Baum mit eigenem Titel ist ein Schritt mit Meldung, und der neue Titel kommt in der aktiven Sprache', () => {
    setSprache('en');
    s().newTree();
    s().setTitle('Mein Titel');
    s().neuBeginnen();
    expect(s().meldung).not.toBeNull();
    expect(s().title).toBe('New decision');
    setSprache('de');
    s().setTitle('Anderer');
    s().neuBeginnen();
    expect(s().title).toBe('Neue Entscheidung');
  });
});

describe('Sätze der Auswertung in beiden Sprachen (AW-25 bis AW-29, SP-39)', () => {
  const kante = (id: string, source: string, label: string, pros: number[], cons: number[] = []): DecisionEdge =>
    ({
      id,
      source,
      target: `z-${id}`,
      type: 'decision',
      data: {
        label,
        reasoning: '',
        pros: pros.map((w, i) => ({ id: `${id}p${i}`, text: 'x', weight: w })),
        cons: cons.map((w, i) => ({ id: `${id}c${i}`, text: 'x', weight: w })),
      },
    }) as DecisionEdge;
  const satz = (sprache: Sprache, edges: DecisionEdge[]) => {
    setSprache(sprache);
    const a = auswerten('r', edges);
    return a.satz ? [a.satz.kopf, a.satz.zusatz] : [a.leertext];
  };

  it('Vorsprung von einem Punkt: Einzahl, knapp', () => {
    const e = [kante('x', 'r', 'A', [3]), kante('y', 'r', 'B', [2])];
    expect(satz('de', e)).toEqual(['A liegt vorne, einen Punkt vor B.', 'Knapp. Ein starkes Argument mehr kann das Ergebnis drehen.']);
    expect(satz('en', e)).toEqual(['A leads B by one point.', 'Close. One more strong argument could flip the result.']);
  });

  it('Vorsprung von zwei Punkten: Mehrzahl, knapp', () => {
    const e = [kante('x', 'r', 'A', [3]), kante('y', 'r', 'B', [1])];
    expect(satz('de', e)[0]).toBe('A liegt vorne, 2 Punkte vor B.');
    expect(satz('en', e)[0]).toBe('A leads B by 2 points.');
  });

  it('Vorsprung ab drei Punkten: deutlich', () => {
    const e = [kante('x', 'r', 'A', [3, 3]), kante('y', 'r', 'B', [1, 1])];
    expect(satz('de', e)).toEqual(['A liegt vorne, 4 Punkte vor B.', 'Deutlich. Ein einzelnes Argument dreht das Ergebnis nicht.']);
    expect(satz('en', e)).toEqual(['A leads B by 4 points.', "Clear. A single argument won't flip the result."]);
  });

  it('Option ohne Namen heißt „Option ohne Namen“ bzw. „Unnamed option“, Nutzernamen bleiben', () => {
    const e = [kante('x', 'r', '', [3]), kante('y', 'r', 'Netlify', [1])];
    expect(satz('de', e)[0]).toBe('Option ohne Namen liegt vorne, 2 Punkte vor Netlify.');
    expect(satz('en', e)[0]).toBe('Unnamed option leads Netlify by 2 points.');
  });

  it('Gleichstand mit zwei: „und“ / „and“', () => {
    const e = [kante('x', 'r', 'A', [2]), kante('y', 'r', 'B', [2]), kante('z', 'r', 'C', [1])];
    expect(satz('de', e)).toEqual(['Gleichstand: A und B haben beide +2.', 'Ein Argument mehr entscheidet.']);
    expect(satz('en', e)).toEqual(['Tie: A and B both have +2.', 'One more argument decides it.']);
  });

  it('Gleichstand mit drei und mehr: „A, B und C“ / „A, B, and C“ (Komma vor „and“)', () => {
    const e = [kante('x', 'r', 'A', [2]), kante('y', 'r', 'B', [2]), kante('z', 'r', 'C', [2]), kante('w', 'r', 'D', [1])];
    expect(satz('de', e)[0]).toBe('Gleichstand: A, B und C haben alle +2.');
    expect(satz('en', e)[0]).toBe('Tie: A, B, and C all have +2.');
    const vier = [...e.slice(0, 3), kante('v', 'r', 'D', [2])];
    expect(satz('de', vier)[0]).toBe('Gleichstand: A, B, C und D haben alle +2.');
    expect(satz('en', vier)[0]).toBe('Tie: A, B, C, and D all have +2.');
  });

  it('Leertexte in beiden Sprachen', async () => {
    const zeigeLeer = (sprache: Sprache, edges: DecisionEdge[]) => {
      setSprache(sprache);
      return auswerten('r', edges).leertext;
    };
    expect(zeigeLeer('de', [])).toBe('keine-option');
    expect(zeigeLeer('en', [kante('x', 'r', 'A', [3])])).toBe('eine-option');
    expect(tr('aw.leer.keine')).toBe('This question has no options yet. Add one with “+ Add option” on the question.');
    expect(tr('aw.leer.eine')).toBe('Nothing to compare yet. This question has only one option.');
    expect(tr('aw.leer.wenig')).toBe('Nothing to compare yet. Give at least two options of this question an argument.');
    setSprache('de');
    expect(tr('aw.leer.keine')).toBe('Diese Frage hat noch keine Optionen. Leg mit „+ Option hinzufügen“ an der Frage eine an.');
  });

  it('Zahlen folgen der Sprache: „2,5“ bzw. „2.5“, Vorzeichen bleibt (SP-39)', () => {
    setSprache('de');
    expect([formatWertung(3), formatWertung(0), formatWertung(-1), formatWertung(2.5), formatWertung(-0.5)]).toEqual(['+3', '0', '-1', '+2,5', '-0,5']);
    expect(eigenerWertText(2.5)).toBe('eigener Wert 2,5');
    setSprache('en');
    expect([formatWertung(3), formatWertung(0), formatWertung(-1), formatWertung(2.5), formatWertung(-0.5)]).toEqual(['+3', '0', '-1', '+2.5', '-0.5']);
    expect(eigenerWertText(2.5)).toBe('custom value 2.5');
    expect(eigenerWertText(undefined)).toBe('custom value missing');
  });

  it('Namen für Vorlese-Programme: Einzahl und Mehrzahl der Optionen, Rollenwörter in der Sprache', () => {
    const nodes = [
      { id: 'r', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Wo?', remark: '' } },
      { id: 'a', type: 'decision', position: { x: 0, y: 0 }, data: { question: 'Wann?', remark: '' } },
    ] as DecisionNode[];
    const edges = [kante('x', 'r', 'Tailnet', [3]), kante('y', 'r', '', [])];
    const lesen = () => ({
      frage: anzeigeNodes(nodes, edges).map((n) => [n.ariaLabel, (n.domAttributes as Record<string, string>)['aria-roledescription']]),
      option: anzeigeEdges(edges).map((e) => [e.ariaLabel, (e.domAttributes as Record<string, string>)['aria-roledescription']]),
    });
    setSprache('de');
    expect(lesen()).toEqual({
      frage: [['Frage: Wo?, 2 Optionen', 'Frage'], ['Frage: Wann?, 0 Optionen', 'Frage']],
      option: [['Option: Tailnet, Wertung +3', 'Option'], ['Option: Option ohne Namen, noch nicht bewertet', 'Option']],
    });
    setSprache('en');
    expect(lesen()).toEqual({
      frage: [['Question: Wo?, 2 options', 'question'], ['Question: Wann?, 0 options', 'question']],
      option: [['Option: Tailnet, score +3', 'option'], ['Option: Unnamed option, not scored yet', 'option']],
    });
    expect(anzeigeNodes([nodes[0]], [kante('x', 'r', 'A', [])])[0].ariaLabel).toBe('Question: Wo?, 1 option');
  });
});

describe('Tab-Reihenfolge = sichtbare Reihenfolge (SP-34)', () => {
  /** Namen der Elemente der Kopfleiste in DOM-Reihenfolge; ohne gesperrte Knöpfe */
  const folge = () =>
    [...host.querySelectorAll<HTMLElement>('header input, header button:not(:disabled)')].map((el) => {
      if (el.tagName === 'INPUT') return 'Titel';
      if (el.dataset.sprache) return 'Sprache';
      if (el.dataset.intro === 'hilfe') return 'Hilfe';
      if (el.dataset.verlauf) return el.dataset.verlauf === 'rueckgaengig' ? 'Rückgängig' : 'Wiederholen';
      if (el.dataset.aktion) return { neu: 'Neu', laden: 'Laden', speichern: 'Speichern' }[el.dataset.aktion]!;
      if (el.id === 'auswertung-knopf') return 'Auswertung';
      return el.getAttribute('aria-label')!;
    });

  it('ab 1280 px: Titel, Rückgängig, Wiederholen, Darstellung, Auswertung, Neu, Laden, Speichern, Sprache, Hilfe', async () => {
    matchMediaMit(false, true);
    baum();
    s().setTitle('x');
    s().schliesseTextschritt(); // ein Schritt: Rückgängig ist frei
    zeige();
    await warte();
    expect(folge()).toEqual(['Titel', 'Rückgängig', 'Kurz', 'Normal', 'Alles', 'Auswertung', 'Neu', 'Laden', 'Speichern', 'Sprache', 'Hilfe']);
  });

  it('768 bis 1279 px: Titel, Rückgängig, Wiederholen, Sprache, Hilfe, dann Darstellung, Auswertung, Neu, Laden, Speichern', async () => {
    matchMediaMit(false, false);
    baum();
    s().setTitle('x');
    s().schliesseTextschritt();
    zeige();
    await warte();
    expect(folge()).toEqual(['Titel', 'Rückgängig', 'Sprache', 'Hilfe', 'Kurz', 'Normal', 'Alles', 'Auswertung', 'Neu', 'Laden', 'Speichern']);
  });

  it('unter 768 px: Titel, Rückgängig, Wiederholen, Sprache, Hilfe, Darstellung, Neu, Laden, Speichern (die Auswertung ist dort ein Reiter)', async () => {
    matchMediaMit(true, false);
    baum();
    s().setTitle('x');
    s().schliesseTextschritt();
    zeige();
    await warte();
    // „Auswertung“ steht im DOM, ist am Handy aber `display: none` (jsdom kennt das CSS nicht) und fehlt in der Tab-Reihenfolge
    expect(folge().filter((n) => n !== 'Auswertung')).toEqual(['Titel', 'Rückgängig', 'Sprache', 'Hilfe', 'Kurz', 'Normal', 'Alles', 'Neu', 'Laden', 'Speichern']);
  });

  it('auch mit beiden Knöpfen frei (nach Rückgängig): Wiederholen steht direkt hinter Rückgängig', async () => {
    matchMediaMit(false, true);
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().addOption(wurzel);
    s().rueckgaengig();
    zeige();
    await warte();
    const f = folge();
    expect(f.slice(0, 3)).toEqual(['Titel', 'Rückgängig', 'Wiederholen']);
    expect(f.slice(-2)).toEqual(['Sprache', 'Hilfe']);
  });
});

describe('SP-33: der Umschalter bleibt unter Rundgang und Hilfe bedienbar', () => {
  const gesperrt = (el: Element) => el.closest('[inert]') !== null;

  it('Rundgang: alles in der Kopfleiste ist gesperrt, nur der Umschalter nicht; er liegt über der Abdunklung (z-[110] über z-[100])', async () => {
    useRundgang.getState().starteErstlauf();
    zeige();
    await warte();
    for (const el of host.querySelectorAll('header input, header button')) {
      expect(gesperrt(el), el.getAttribute('aria-label') ?? el.tagName).toBe(!el.hasAttribute('data-sprache'));
    }
    expect(knopfSprache().className).toContain('z-[110]');
    expect(document.querySelector('[data-rundgang]')!.className).toContain('z-[100]');
    // der Rundgang bleibt beim selben Schritt (SP-19)
    const schritt = useRundgang.getState().schritt;
    klick(knopfSprache());
    expect(useRundgang.getState().schritt).toBe(schritt);
    expect(useRundgang.getState().aktiv).toBe(true);
    expect(getSprache()).toBe('en'); // die Tests starten auf Deutsch, der Klick schaltet um
  });

  it('Hilfe am Rechner: der Umschalter bleibt bedienbar und liegt über der Abdunklung (z-[110] über z-[90])', async () => {
    zeige();
    await warte();
    act(() => useRundgang.getState().oeffneHilfe());
    expect(gesperrt(knopfSprache())).toBe(false);
    expect(gesperrt(host.querySelector('header [data-intro="hilfe"]')!)).toBe(true);
    expect(knopfSprache().className).toContain('z-[110]');
    expect(document.querySelector('[data-hilfe-hintergrund]')!.className).toContain('z-[90]');
    klick(knopfSprache());
    expect(useRundgang.getState().hilfeOffen).toBe(true);
  });

  it('Hilfe am Handy (volle Fläche): die Kopfleiste ist verdeckt, der Umschalter liegt nicht darüber und ist gesperrt', async () => {
    matchMediaMit(true, false);
    zeige();
    await warte();
    act(() => useRundgang.getState().oeffneHilfe());
    expect(gesperrt(knopfSprache())).toBe(true);
    expect(knopfSprache().className).not.toContain('z-[110]');
  });

  it('ohne Rundgang und Hilfe ist nichts gesperrt', async () => {
    zeige();
    await warte();
    expect(host.querySelector('header [inert]')).toBeNull();
  });
});

describe('R22-S1: Wechsel ohne Neuladen an gezeichnetem Baum und offener Auswertung (SP-13, SP-24)', () => {
  const lese = (sel: string, attr: string) => host.querySelector(sel)?.getAttribute(attr) ?? null;
  /** jsdom misst nichts: feste Maße und Anschlusspunkte, sonst zeichnet React Flow keine Wege (wie Baum.test.tsx) */
  const messe = () =>
    s().setNodes(
      s().nodes.map(
        (n) =>
          ({
            ...n,
            width: 200,
            height: 60,
            measured: { width: 200, height: 60 },
            handles: [
              { id: null, type: 'source', position: 'right', x: 200, y: 30, width: 6, height: 6 },
              { id: null, type: 'target', position: 'left', x: 0, y: 30, width: 6, height: 6 },
            ],
          }) as never,
      ),
    );
  const steuerung = () =>
    [...host.querySelectorAll('.react-flow__controls button')].map((b) => b.getAttribute('aria-label')).join('|');

  it('Baum: Namen und Rollen der Fragen und Optionen sowie die Steuerung wechseln mit, in beide Richtungen', async () => {
    const { wurzel, a } = baum();
    s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: 'gut', weight: 3 }] });
    messe();
    ladeSprache();
    zeige();
    await warte();
    const knoten = `.react-flow__node[data-id="${wurzel}"]`;
    const kante = `.react-flow__edge[data-id="${a.edgeId}"]`;
    expect(lese(knoten, 'aria-label')).toMatch(/^Question: Wo hosten\?, 2 options/);
    expect(lese(kante, 'aria-label')).toMatch(/^Option: Tailnet, score /);
    expect(steuerung()).toContain('Zoom in');

    klick(knopfSprache());
    await warte();
    expect(lese(knoten, 'aria-label')).toMatch(/^Frage: Wo hosten\?, 2 Optionen/);
    expect(lese(kante, 'aria-label')).toMatch(/^Option: Tailnet, Wertung /);
    expect(steuerung()).toContain('Vergrößern');
    expect(steuerung()).not.toContain('Zoom in');

    klick(knopfSprache());
    await warte();
    expect(lese(knoten, 'aria-label')).toMatch(/^Question: /);
    expect(lese(kante, 'aria-label')).toMatch(/^Option: Tailnet, score /);
    expect(steuerung()).toContain('Zoom in');
  });

  it('offene Auswertung: Ergebnis-Satz und Namen wechseln mit, ohne dass sich der Baum ändert', async () => {
    const { a, b } = baum();
    s().updateEdge(a.edgeId, { pros: [{ id: 'p1', text: 'gut', weight: 3 }] });
    s().updateEdge(b.edgeId, { pros: [{ id: 'p2', text: 'ok', weight: 1 }] });
    ladeSprache();
    zeige();
    await warte();
    klick(host.querySelector('header button[aria-controls="auswertung"]')!);
    await warte();
    const text = () => host.querySelector('#auswertung')!.textContent!;
    expect(text()).toContain('Tailnet leads Netlify by ');
    expect(text()).toContain('Results');

    klick(knopfSprache());
    await warte();
    expect(text()).toContain('Tailnet liegt vorne, ');
    expect(text()).toContain('vor Netlify.');
    expect(text()).not.toContain('leads');
    expect(text()).not.toContain('Results');

    klick(knopfSprache());
    await warte();
    expect(text()).toContain('Tailnet leads Netlify by ');
  });
});
