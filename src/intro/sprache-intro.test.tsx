import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import App from '@/App';
import { autoRestore, autoSave } from '@/utils/localStorage';
import { SPRACHE_SCHLUESSEL, ladeSprache, setSprache, getSprache } from '@/i18n';
import { de } from '@/i18n/de';
import { en } from '@/i18n/en';
import { BEISPIEL_DE, BEISPIEL_EN, beispielZumLaden } from './beispiel';
import { INTRO_SCHLUESSEL, merkeIntroGesehen } from './merker';
import { SCHRITTE, SCHRITT_ANZAHL } from './schritte';
import { useRundgang } from './useRundgang';

/**
 * E12, Teil 2: Rundgang, Hilfe und Beispielbaum in beiden Sprachen (SP-19, SP-24, SP-28, SP-28a, Lücke 6, R21-K1).
 * Die Tests lesen den Inhalt der Texte, nicht nur die Schlüssel (R21-K1).
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();
const r = () => useRundgang.getState();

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
  window.matchMedia = ((query: string) => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
    onchange: null, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  localStorage.clear();
  ladeSprache(); // ohne gespeicherte Wahl: Englisch
  useRundgang.setState({
    aktiv: false, schritt: 0, modus: null, autosaveAus: false, hilfeOffen: false, kopie: null, verlaufKopie: null, vorher: null,
  });
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  s().setViewMode('normal');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const zeige = () => act(() => root.render(<App />));
const warte = (ms = 60) => act(async () => void (await new Promise((res) => setTimeout(res, ms))));
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const knopf = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
const umschalter = () => document.querySelector<HTMLButtonElement>('button[data-sprache]')!;
const dialog = () => document.querySelector('[role="dialog"]')?.textContent ?? '';
const ids = (f: { nodes: { id: string }[]; edges: { id: string }[] }) => [...f.nodes.map((n) => n.id), ...f.edges.map((e) => e.id)];
const eigenerBaum = () => ({
  ...beispielZumLaden(),
  title: 'My tree',
  nodes: [
    { id: 'n1', type: 'decision' as const, position: { x: 12, y: 34 }, data: { question: 'Buy a car?', remark: 'soon' } },
    { id: 'n2', type: 'decision' as const, position: { x: 400, y: 5 }, data: { question: '', remark: '' } },
  ],
  edges: [
    {
      id: 'e1', source: 'n1', target: 'n2', type: 'decision',
      data: { label: 'Used', reasoning: 'cheap', pros: [{ id: 'p1', text: 'Price', weight: 3 }], cons: [] },
    },
  ],
});
const stand = () => structuredClone({ title: s().title, nodes: s().nodes, edges: s().edges });
const inhaltAutosave = () => {
  const d = autoRestore()!;
  return { title: d.title, nodes: d.nodes, edges: d.edges };
};

describe('Erster Besuch ohne gespeicherte Wahl (SP-20, SP-28)', () => {
  it('englisches Beispiel und englischer Rundgang, nichts in `decidr_lang`', async () => {
    expect(getSprache()).toBe('en');
    await zeige();
    await warte();
    expect(r().aktiv).toBe(true);
    expect(s().title).toBe(en['beispiel.titel']);
    expect(s().nodes.find((n) => n.id === 'bsp-wurzel')!.data.question).toBe(en['beispiel.wurzel.frage']);
    expect(dialog()).toContain('Welcome to Decidr');
    expect(dialog()).toContain('1 of 10');
    expect(knopf('Start tour')).toBeDefined();
    expect(knopf('Skip')).toBeDefined();
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBeNull();
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('Wechsel während des Rundgangs (SP-19, SP-28a)', () => {
  it('Schritt bleibt, Texte und Beispiel wechseln, IDs und Gewichte bleiben; der Wechsel bricht den Rundgang nicht ab', async () => {
    await zeige();
    await warte();
    act(() => r().weiter());
    act(() => r().weiter());
    await warte();
    expect(r().schritt).toBe(2);
    expect(dialog()).toContain('Adding options');
    expect(dialog()).toContain('“+ Add option” creates a possible answer.');
    const vorher = stand();
    const anordnen = s().neuAnordnen;

    await klick(umschalter());
    await warte();
    expect(getSprache()).toBe('de');
    expect(s().neuAnordnen).toBe(anordnen + 1); // gleiche IDs: ohne diesen Anstoß bliebe die Canvas bei Lage {0,0}
    expect(r().aktiv).toBe(true);
    expect(r().schritt).toBe(2);
    expect(dialog()).toContain('Optionen anlegen');
    expect(dialog()).toContain('Mit „+ Option hinzufügen“ legst du eine mögliche Antwort an.');
    expect(dialog()).toContain('3 von 10');
    expect(s().title).toBe(de['beispiel.titel']);
    expect(s().nodes.find((n) => n.id === 'bsp-wurzel')!.data.question).toBe(de['beispiel.wurzel.frage']);
    expect(s().edges.find((e) => e.id === 'bsp-o-meer')!.data!.label).toBe('Ans Meer');
    const nachher = stand();
    expect(ids(nachher)).toEqual(ids(vorher));
    expect(nachher.edges.map((e) => [e.data!.pros.map((p) => p.weight), e.data!.cons.map((c) => c.weight)])).toEqual(
      vorher.edges.map((e) => [e.data!.pros.map((p) => p.weight), e.data!.cons.map((c) => c.weight)]),
    );
    expect(s().selectedEdgeId).toBeNull(); // Schritt 3 markiert die Frage, keine Option
    // der Verlauf bleibt leer: der Tausch ist kein Schritt
    expect(s().verlauf.zurueck).toEqual([]);

    await klick(umschalter());
    await warte();
    expect(s().title).toBe(en['beispiel.titel']);
    expect(dialog()).toContain('Adding options');
  });

  it('Schritt 4 und 7 stellen ihre Auswahl nach dem Tausch wieder her (Option gewählt, Auswertung offen)', async () => {
    await zeige();
    await warte();
    for (let i = 0; i < 3; i++) act(() => r().weiter());
    await warte();
    expect(s().selectedEdgeId).toBe('bsp-o-meer');
    await klick(umschalter());
    await warte();
    expect(s().selectedEdgeId).toBe('bsp-o-meer');
    expect(dialog()).toContain('Dafür und dagegen');
    for (let i = 0; i < 3; i++) act(() => r().weiter());
    await warte();
    expect(r().schritt).toBe(6);
    expect(s().auswertungOffen).toBe(true);
    await klick(umschalter());
    await warte();
    expect(s().auswertungOffen).toBe(true);
    expect(s().auswertungFrageId).toBe('bsp-wurzel');
    expect(dialog()).toContain('The results');
  });

  it('alle 10 Schritte haben in beiden Sprachen einen Titel und einen Text, die nicht als Schlüssel stehen bleiben', () => {
    expect(SCHRITT_ANZAHL).toBe(10);
    for (const w of [de, en]) {
      for (const st of SCHRITTE) {
        expect(w[st.titel].length).toBeGreaterThan(2);
        expect(w[st.text].length).toBeGreaterThan(10);
        expect(w[st.text]).not.toMatch(/^(tour|hilfe)\./);
      }
    }
  });

  it('Nach dem Ende tauscht ein Wechsel das Beispiel nicht mehr; eigene Änderungen bleiben (SP-28a, SP-26)', async () => {
    await zeige();
    await warte();
    await klick(knopf('Skip')!);
    await warte();
    expect(r().aktiv).toBe(false);
    act(() => s().setTitle('My own title'));
    const vorher = stand();
    expect(vorher.nodes[0].data.question).toBe(en['beispiel.wurzel.frage']);
    await klick(umschalter());
    await warte();
    expect(getSprache()).toBe('de');
    expect(stand()).toEqual(vorher);
    expect(s().title).toBe('My own title');
    expect(document.body.textContent).toContain('Hilfe');
  });

  it('„Beispiel behalten“ am letzten Schritt: danach bleibt das Beispiel in der Sprache von dort', async () => {
    await zeige();
    await warte();
    for (let i = 0; i < SCHRITT_ANZAHL - 1; i++) act(() => r().weiter());
    await warte();
    await klick(umschalter()); // auf dem letzten Schritt noch Teil des Rundgangs
    await warte();
    expect(s().title).toBe(de['beispiel.titel']);
    await klick(knopf('Beispiel behalten')!);
    await warte();
    expect(r().aktiv).toBe(false);
    await klick(umschalter());
    await warte();
    expect(s().title).toBe(de['beispiel.titel']); // nicht mehr getauscht
  });
});

describe('Wiederholung über „Hilfe“ (SP-28, IN-43, IN-44)', () => {
  async function mitEigenemBaum() {
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    act(() => s().deleteOption('e1'));
    await warte();
  }

  it('das Beispiel kommt in der aktiven Sprache; eigener Baum, Auto-Save und Verlauf bleiben, auch bei Wechsel mitten im Rundgang', async () => {
    await mitEigenemBaum();
    expect(r().aktiv).toBe(false);
    const eigen = stand();
    const verlaufVorher = structuredClone(s().verlauf);
    const autoVorher = inhaltAutosave();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await warte();
    expect(dialog()).toContain('How Decidr works, in short.');
    await klick(knopf('Start tour')!);
    await warte();
    expect(r().modus).toBe('wiederholung');
    expect(s().title).toBe(en['beispiel.titel']);
    expect(inhaltAutosave()).toEqual(autoVorher);

    await klick(umschalter());
    await warte();
    expect(s().title).toBe(de['beispiel.titel']);
    expect(dialog()).toContain('Willkommen bei Decidr');
    expect(inhaltAutosave()).toEqual(autoVorher);
    expect(r().kopie?.title).toBe('My tree'); // der eigene Baum liegt unberührt in der Kopie

    // über „Überspringen“ beenden: eigener Baum und Verlauf wie vorher
    await klick(knopf('Überspringen')!);
    await warte();
    expect(r().aktiv).toBe(false);
    expect(stand()).toEqual(eigen);
    expect(s().verlauf).toEqual(verlaufVorher);
    expect(inhaltAutosave()).toEqual(autoVorher);
    expect(getSprache()).toBe('de');
  });

  it('deutsche Sprache: die Wiederholung zeigt das deutsche Beispiel', async () => {
    merkeIntroGesehen();
    setSprache('de', { merken: false });
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await warte();
    await klick(knopf('Rundgang starten')!);
    await warte();
    expect(s().title).toBe(de['beispiel.titel']);
    expect(dialog()).toContain('Willkommen bei Decidr');
  });

  it('die Wiederholung nennt am Ende den eigenen Baum, in beiden Sprachen', async () => {
    await mitEigenemBaum();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await warte();
    await klick(knopf('Start tour')!);
    await warte();
    for (let i = 0; i < SCHRITT_ANZAHL - 1; i++) act(() => r().weiter());
    await warte();
    expect(dialog()).toContain("Next, you'll see your own tree again.");
    expect(knopf('Done')).toBeDefined();
    await klick(umschalter());
    await warte();
    expect(dialog()).toContain('Gleich siehst du wieder deinen eigenen Baum.');
    expect(knopf('Fertig')).toBeDefined();
  });
});

describe('Hilfe in beiden Sprachen (SP-19, SP-24)', () => {
  it('bleibt beim Wechsel offen, Inhalt in der neuen Sprache; Knopf, Titel und Schließen wechseln mit', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    const hk = document.querySelector<HTMLButtonElement>('[data-intro="hilfe"]')!;
    expect(hk.getAttribute('aria-label')).toBe('Help');
    expect(hk.title).toBe('Help and tour');
    await klick(hk);
    await warte();
    expect(dialog()).toContain('Help');
    expect(dialog()).toContain('Arguments and weight');
    expect(document.querySelector('[role="dialog"] [aria-label="Close"]')).not.toBeNull();
    await klick(umschalter());
    await warte();
    expect(r().hilfeOffen).toBe(true);
    expect(dialog()).toContain('Argumente und Gewicht');
    expect(dialog()).toContain('So funktioniert Decidr in Kürze.');
    expect(document.querySelector('[role="dialog"] [aria-label="Schließen"]')).not.toBeNull();
    expect(document.querySelector('[data-intro="hilfe"]')!.getAttribute('aria-label')).toBe('Hilfe');
    expect(document.querySelector('[role="dialog"]')!.querySelector('h2')!.textContent).toBe('Hilfe');
  });

  it('Reihenfolge der Abschnitte ist in beiden Sprachen gleich, „Undo“ zwischen „Start over“ und „Keyboard“', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await warte();
    const titel = [...document.querySelectorAll('[role="dialog"] h3')].map((h) => h.textContent);
    expect(titel).toEqual([
      'Question', 'Options', 'Arguments and weight', 'Score', 'Follow-up questions', 'Results', 'Display',
      'Save and open', 'Start over', 'Undo', 'Keyboard',
    ]);
  });
});

describe('Festgelegte Wörter (Fabian, 13.12.): Compact / Normal / Detailed und Results', () => {
  it('Rundgang Schritt 7 und 8 und die Hilfe nennen die englischen Wörter; „Brief“ und „Full“ kommen nicht vor', () => {
    expect(en['tour.auswertung.titel']).toBe('The results');
    expect(en['tour.darstellung.text']).toContain('Compact, Normal, or Detailed');
    expect(en['hilfe.darstellung.text']).toContain('Compact, Normal, or Detailed');
    expect(en['hilfe.auswertung.titel']).toBe('Results');
    expect(en['hilfe.auswertung.handy']).toContain('“Results” tab');
    const alle = Object.entries(en).filter(([k]) => /^(tour|hilfe)\./.test(k));
    for (const [k, text] of alle) expect(text, k).not.toMatch(/\b(Brief|Full)\b/);
  });
});

describe('R21-K1 / E11: kein Rundgang- oder Hilfetext sagt, an der ersten Frage lasse sich die Farbe ändern', () => {
  it.each([
    ['en', en],
    ['de', de],
  ] as const)('%s: Rundgang Schritt 2 und Hilfe „Frage“ nennen Text und Bemerkung, nicht die Farbe', (_, w) => {
    for (const k of ['tour.frage.text', 'hilfe.frage.text'] as const) {
      expect(w[k], k).not.toMatch(/colou?r|farbe/i);
    }
    expect(en['tour.frage.text']).toBe('Every decision starts with a question. Select it to change its text and note.');
    expect(en['hilfe.frage.text']).toBe('Every decision starts with a question. Select a question to change its text and note.');
    expect(de['tour.frage.text']).toBe('Jede Entscheidung beginnt mit einer Frage. Wähl sie aus, um Text und Bemerkung zu ändern.');
    expect(de['hilfe.frage.text']).toBe('Jede Entscheidung beginnt mit einer Frage. Wähl eine Frage aus, um Text und Bemerkung zu ändern.');
  });

  it('kein tour.*-, hilfe.*- oder beispiel.*-Text enthält „Farbe“/„color“', () => {
    for (const w of [de, en]) {
      for (const [k, text] of Object.entries(w)) {
        if (/^(tour|hilfe|beispiel)\./.test(k)) expect(text, k).not.toMatch(/colou?r|farbe/i);
      }
    }
  });

  it('gerendert: der Text von Rundgang Schritt 2 steht in beiden Sprachen im Dialog', async () => {
    await zeige();
    await warte();
    act(() => r().weiter());
    await warte();
    expect(dialog()).toContain('Select it to change its text and note.');
    expect(dialog()).not.toMatch(/colou?r/i);
    await klick(umschalter());
    await warte();
    expect(dialog()).toContain('Wähl sie aus, um Text und Bemerkung zu ändern.');
    expect(dialog()).not.toMatch(/farbe/i);
  });
});

describe('Lücke 6: `{shortcut}` in der Hilfe, gleicher Wert wie an den Knöpfen', () => {
  async function hilfeText() {
    merkeIntroGesehen();
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await warte();
    return dialog();
  }

  it('beide Wörterbücher nennen den Platzhalter, nicht ein festes Kürzel', () => {
    expect(en['hilfe.rueckgaengig.text']).toContain('{shortcut}');
    expect(de['hilfe.rueckgaengig.text']).toContain('{shortcut}');
    expect(en['hilfe.rueckgaengig.text']).not.toMatch(/Ctrl|Strg/);
    expect(de['hilfe.rueckgaengig.text']).not.toMatch(/Ctrl|Strg/);
  });

  it('Windows/Linux: Ctrl+Z bzw. Strg+Z, wie am Knopf', async () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Linux armv8l');
    const text = await hilfeText();
    expect(text).toContain('“Undo” in the header or Ctrl+Z reverts the last change.');
    expect(text).not.toContain('{shortcut}');
    expect(document.querySelector('[data-intro="hilfe"]')).not.toBeNull();
    expect(document.body.innerHTML).toContain('Ctrl+Z');
    await klick(umschalter());
    await warte();
    expect(dialog()).toContain('„Rückgängig“ in der Kopfleiste oder Strg+Z nimmt die letzte Änderung zurück.');
  });

  it('Mac: ⌘Z in beiden Sprachen', async () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const text = await hilfeText();
    expect(text).toContain('“Undo” in the header or ⌘Z reverts the last change.');
    expect(text).not.toMatch(/Ctrl|\{shortcut\}/);
    await klick(umschalter());
    await warte();
    expect(dialog()).toContain('oder ⌘Z nimmt die letzte Änderung zurück.');
    expect(dialog()).not.toMatch(/Strg|\{shortcut\}/);
  });
});

describe('Beispielbaum je Sprache (SP-28, SP-28a)', () => {
  it('gleiche IDs, gleiche Gewichte, gleiche Reihenfolge; die Texte unterscheiden sich', () => {
    expect(ids(BEISPIEL_EN)).toEqual(ids(BEISPIEL_DE));
    const gewichte = (f: typeof BEISPIEL_DE) => f.edges.map((e) => [e.data!.pros.map((p) => p.weight), e.data!.cons.map((c) => c.weight)]);
    expect(gewichte(BEISPIEL_EN)).toEqual(gewichte(BEISPIEL_DE));
    expect(BEISPIEL_EN.title).toBe('Example: Summer vacation');
    expect(BEISPIEL_DE.title).toBe('Beispiel: Sommerurlaub');
    expect(BEISPIEL_EN.edges.map((e) => e.data!.label)).toEqual([
      'The beach', 'The mountains', 'Stay home', 'Vacation rental', 'Campsite',
    ]);
  });

  it('die Zahlen des Rundgangs stimmen mit beiden Fassungen (Schritt 5: Strand +3, 5 dafür, 2 dagegen; Schritt 7: 2 Punkte vor)', () => {
    for (const f of [BEISPIEL_DE, BEISPIEL_EN]) {
      const summe = (xs: { weight: number }[]) => xs.reduce((a, x) => a + x.weight, 0);
      const wert = (id: string) => {
        const e = f.edges.find((x) => x.id === id)!;
        return [summe(e.data!.pros), summe(e.data!.cons)];
      };
      expect(wert('bsp-o-meer')).toEqual([5, 2]);
      expect(wert('bsp-o-berge')).toEqual([3, 2]);
    }
    expect(en['tour.wertung.text']).toContain('has 5 for and 2 against, so +3');
    expect(de['tour.wertung.text']).toContain('hat 5 dafür und 2 dagegen, also +3');
  });

  it('`beispielZumLaden` nimmt die aktive Sprache und liefert eine frische Kopie', () => {
    expect(beispielZumLaden().title).toBe('Example: Summer vacation');
    setSprache('de', { merken: false });
    expect(beispielZumLaden().title).toBe('Beispiel: Sommerurlaub');
    expect(beispielZumLaden()).not.toBe(BEISPIEL_DE);
  });

  it('Schlüssel getrennt: Sprache, Merker und Auto-Save sind drei Einträge im Speicher', async () => {
    await zeige();
    await warte();
    await klick(umschalter());
    await klick(knopf('Überspringen')!);
    await warte();
    expect(localStorage.getItem(SPRACHE_SCHLUESSEL)).toBe('de');
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).not.toBeNull();
    expect(localStorage.getItem('decidr_autosave')).not.toBeNull();
    expect(localStorage.getItem('decidr_autosave')).not.toMatch(/"lang"|decidr_lang/);
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).not.toMatch(/"lang"|de"/);
  });
});
