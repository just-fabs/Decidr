import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import App from '@/App';
import { autoRestore, autoSave } from '@/utils/localStorage';
import { beispielZumLaden } from './beispiel';
import { INTRO_SCHLUESSEL, merkeIntroGesehen } from './merker';
import { de as TEXTE } from '@/i18n/de';
import { useRundgang } from './useRundgang';

/**
 * Zusammenspiel Rundgang (Spec Intro) und Verlauf (Spec „Leichter bauen“ Abschnitt E):
 * IN-2, IN-15, IN-43, IN-44, IN-47. Gebaut ist die Variante „erhalten“: Der Verlauf des eigenen Baums
 * kommt nach der Wiederholung unverändert zurück (IN-44); während des Rundgangs ist er leer.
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
const taste = (init: KeyboardEventInit) =>
  act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })));
const stand = () => structuredClone({ title: s().title, nodes: s().nodes, edges: s().edges });
const eigenerBaum = () => ({
  ...beispielZumLaden(),
  title: 'Mein Baum',
  nodes: [
    { id: 'n1', type: 'decision' as const, position: { x: 12, y: 34 }, data: { question: 'Auto kaufen?', remark: 'bald', colorIndex: 2 } },
    { id: 'n2', type: 'decision' as const, position: { x: 400, y: 5 }, data: { question: '', remark: '' } },
  ],
  edges: [
    {
      id: 'e1', source: 'n1', target: 'n2', type: 'decision',
      data: { label: 'Gebraucht', reasoning: 'billig', pros: [{ id: 'p1', text: 'Preis', weight: 3 }], cons: [] },
    },
  ],
});
const inhaltAutosave = () => {
  const d = autoRestore()!;
  return { title: d.title, nodes: d.nodes, edges: d.edges };
};
/** Eigener Baum mit einem Schritt im Verlauf („Option gelöscht“) und der Meldung dazu */
async function mitEigenemBaumUndSchritt() {
  merkeIntroGesehen();
  autoSave(eigenerBaum());
  await zeige();
  await warte();
  act(() => s().deleteOption('e1'));
  await warte();
}

describe('Erststart: Beispielbaum ohne Verlauf (IN-2)', () => {
  it('das Laden des Beispiels erzeugt keinen Schritt und keine Meldung', async () => {
    await zeige();
    await warte();
    expect(r().aktiv).toBe(true);
    expect(s().title).toBe(TEXTE['beispiel.titel']);
    expect(s().verlauf.zurueck).toEqual([]);
    expect(s().verlauf.vor).toEqual([]);
    expect(s().meldung).toBeNull();
    expect(document.body.textContent).not.toContain('Rückgängig:');
  });

  it('nach dem Ende des Erstlaufs: Verlauf leer, Rückgängig tut nichts, danach Löschen und Rückgängig wie gewohnt', async () => {
    await zeige();
    await warte();
    await klick(knopf(TEXTE['tour.ueberspringen'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    const beispiel = stand();
    expect(s().verlauf.zurueck).toEqual([]);
    expect(s().rueckgaengig()).toBe(false);
    expect(stand()).toEqual(beispiel);
    // eine Option löschen und zurücknehmen
    const anzahl = s().edges.length;
    act(() => s().deleteOption(s().edges[0].id));
    expect(s().edges.length).toBeLessThan(anzahl);
    taste({ key: 'z', ctrlKey: true });
    expect(s().edges.length).toBe(anzahl);
  });
});

describe('Wiederholung: Verlauf des eigenen Baums (IN-43, IN-44)', () => {
  it('Start und Ende erzeugen keinen Schritt und keine Meldung; der Verlauf ist danach unverändert erhalten', async () => {
    await mitEigenemBaumUndSchritt();
    const eigen = stand();
    const verlaufVorher = structuredClone(s().verlauf);
    expect(verlaufVorher.zurueck).toHaveLength(1);
    expect(s().meldung).not.toBeNull();

    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    expect(r().modus).toBe('wiederholung');
    // Während der Wiederholung: Beispiel ohne Verlauf, keine Meldung
    expect(s().title).toBe(TEXTE['beispiel.titel']);
    expect(s().verlauf.zurueck).toEqual([]);
    expect(s().verlauf.vor).toEqual([]);
    expect(s().meldung).toBeNull();

    await klick(knopf(TEXTE['tour.ueberspringen'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    expect(stand()).toEqual(eigen);
    expect(s().verlauf).toEqual(verlaufVorher);
    expect(s().meldung).toBeNull();
    expect(document.body.textContent).not.toContain('Rückgängig:');

    // Rückgängig nimmt den Schritt im EIGENEN Baum zurück, legt nie das Beispiel darüber
    taste({ key: 'z', ctrlKey: true });
    expect(s().title).toBe('Mein Baum');
    expect(s().edges.map((e) => e.id)).toEqual(['e1']);
    expect(s().nodes.map((n) => n.id)).toEqual(['n1', 'n2']);
    // und Wiederholen geht ebenfalls
    taste({ key: 'y', ctrlKey: true });
    expect(s().edges).toHaveLength(0);
  });

  it('Rückgängig nach Schritt-Ende mit „Fertig“ (Schritt 10) legt den eigenen Baum zurück, nie das Beispiel', async () => {
    await mitEigenemBaumUndSchritt();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    for (let i = 0; i < 9; i++) act(() => r().weiter());
    await klick(knopf(TEXTE['tour.fertig'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    taste({ key: 'z', ctrlKey: true });
    expect(s().title).toBe('Mein Baum');
    expect(s().nodes.some((n) => n.id.startsWith('bsp'))).toBe(false);
  });

  it('Esc beendet ebenso: Verlauf des eigenen Baums erhalten', async () => {
    await mitEigenemBaumUndSchritt();
    const verlaufVorher = structuredClone(s().verlauf);
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    await taste({ key: 'Escape' });
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().verlauf).toEqual(verlaufVorher);
  });

  it('Auto-Save bleibt während der Wiederholung unberührt, auch bei Strg+Z, Entf und Rücktaste (IN-43)', async () => {
    await mitEigenemBaumUndSchritt();
    const autosave = inhaltAutosave();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    taste({ key: 'z', ctrlKey: true });
    taste({ key: 'y', ctrlKey: true });
    taste({ key: 'Delete' });
    taste({ key: 'Backspace' });
    await warte();
    expect(inhaltAutosave()).toEqual(autosave);
    expect(r().autosaveAus).toBe(true);
    await klick(knopf(TEXTE['tour.ueberspringen'])!);
    await warte();
    expect(inhaltAutosave().title).toBe('Mein Baum');
  });

  it('Merker bleibt getrennt vom Auto-Save', async () => {
    await mitEigenemBaumUndSchritt();
    expect(JSON.stringify(autoRestore())).not.toContain('intro');
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).not.toBeNull();
    expect(localStorage.getItem('decidr_autosave')).not.toBeNull();
  });
});

describe('IN-15: Während des Rundgangs wirken Verlauf-Bedienungen nicht', () => {
  it('Strg+Z, Strg+Y, Strg+Umschalt+Z, Entf, Rücktaste ändern den Baum nicht und erzeugen keinen Schritt', async () => {
    await zeige();
    await warte();
    expect(r().aktiv).toBe(true);
    act(() => s().selectEdge(s().edges[0].id));
    const vorher = stand();
    for (const init of [
      { key: 'z', ctrlKey: true },
      { key: 'y', ctrlKey: true },
      { key: 'z', ctrlKey: true, shiftKey: true },
      { key: 'Delete' },
      { key: 'Backspace' },
    ]) {
      taste(init);
    }
    expect(stand()).toEqual(vorher);
    expect(s().verlauf.zurueck).toEqual([]);
    expect(s().meldung).toBeNull();
  });

  it('im Rundgang der Wiederholung (mit eigenem Verlauf im Speicher) wirken die Tasten nicht auf das Beispiel', async () => {
    await mitEigenemBaumUndSchritt();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    act(() => s().selectEdge(s().edges[0].id));
    const beispiel = stand();
    taste({ key: 'z', ctrlKey: true });
    taste({ key: 'Delete' });
    expect(stand()).toEqual(beispiel);
    expect(s().title).toBe(TEXTE['beispiel.titel']);
  });

  it('Knöpfe „Rückgängig“ und „Wiederholen“ sind während des Rundgangs gesperrt, Klicks tun nichts', async () => {
    await zeige();
    await warte();
    const vorher = stand();
    for (const art of ['rueckgaengig', 'wiederholen']) {
      const k = document.querySelector<HTMLButtonElement>(`header [data-verlauf="${art}"]`)!;
      expect(k.disabled).toBe(true);
      await klick(k);
    }
    expect(stand()).toEqual(vorher);
  });

  it('bei offener Hilfe wirken Strg+Z und Entf ebenfalls nicht', async () => {
    await mitEigenemBaumUndSchritt();
    const nachSchritt = stand();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    taste({ key: 'z', ctrlKey: true });
    expect(stand()).toEqual(nachSchritt);
    expect(s().verlauf.zurueck).toHaveLength(1);
  });
});

describe('IN-47: Hilfe-Abschnitt „Rückgängig“', () => {
  it('steht zwischen „Neu anfangen“ und „Tastatur“, mit dem Text aus der Spec', async () => {
    merkeIntroGesehen();
    await zeige();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    const titel = [...document.querySelectorAll('[role="dialog"] h3')].map((h) => h.textContent);
    const i = titel.indexOf(TEXTE['hilfe.rueckgaengig.titel']);
    expect(titel[i - 1]).toBe(TEXTE['hilfe.neu.titel']);
    expect(titel[i + 1]).toBe(TEXTE['hilfe.tastatur.titel']);
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain(
      'Fehlgriff? „Rückgängig“ in der Kopfleiste oder Strg+Z nimmt die letzte Änderung zurück.',
    );
    expect(TEXTE['hilfe.rueckgaengig.titel']).toBe('Rückgängig');
  });
});
