import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import App from '@/App';
import { autoRestore, autoSave } from '@/utils/localStorage';
import { auswerten, berechneWertung } from '@/utils/auswertung';
import { BEISPIEL_DE, BSP, beispielZumLaden } from './beispiel';
import { INTRO_SCHLUESSEL, introGesehen, merkeIntroGesehen } from './merker';
import { SCHRITTE, SCHRITT_ANZAHL } from './schritte';
import { de as TEXTE } from '@/i18n/de';
import { tr } from '@/i18n';
import { useRundgang } from './useRundgang';

/**
 * Spec Intro IN-55: Erstlauf, Merker, Beispielbaum, Wiederholung, Hilfe-Knopf. jsdom misst nichts;
 * Lage der Karte und Kopfleiste bei 390/320 px prüft der Browser-Beleg.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();
const r = () => useRundgang.getState();

function matchMediaMit(handy: boolean, breit = false) {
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
  matchMediaMit(false);
  useRundgang.setState({
    aktiv: false, schritt: 0, modus: null, autosaveAus: false, hilfeOffen: false, kopie: null, verlaufKopie: null, vorher: null,
  });
  s().newTree();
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
const taste = (key: string) =>
  act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
const knopf = (text: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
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
      data: { label: 'Gebraucht', reasoning: 'billig', pros: [{ id: 'p1', text: 'Preis', weight: 3 }], cons: [], labelOffsetX: 7, labelOffsetY: -3 },
    },
  ],
});

describe('IN-6: Merker lesen und schreiben', () => {
  it('schreibt genau {"version":1}', () => {
    expect(introGesehen()).toBe(false);
    merkeIntroGesehen();
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).toBe('{"version":1}');
    expect(introGesehen()).toBe(true);
  });

  it.each(['"1"', '1', '{kaputt', '{"version":0}', '{"version":"1"}', 'null', ''])(
    'Wert %s gilt als fehlend',
    (wert) => {
      localStorage.setItem(INTRO_SCHLUESSEL, wert);
      expect(introGesehen()).toBe(false);
    },
  );

  it('gesperrter localStorage: kein Absturz, Merker fehlt (IN-10)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    expect(introGesehen()).toBe(false);
    expect(() => merkeIntroGesehen()).not.toThrow();
  });
});

describe('IN-1 bis IN-5: wann der Rundgang von selbst startet', () => {
  it('kein Autosave, kein Merker: Beispiel wird geladen, Rundgang läuft', async () => {
    await zeige();
    await warte();
    expect(r().aktiv).toBe(true);
    expect(r().modus).toBe('erstlauf');
    expect(s().title).toBe(TEXTE['beispiel.titel']);
    expect(s().nodes.map((n) => n.id)).toContain(BSP.wurzel);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(TEXTE['tour.willkommen.titel']);
    // IN-3: das Beispiel wird wie jeder Baum gesichert
    expect(autoRestore()?.title).toBe(TEXTE['beispiel.titel']);
  });

  it('der leere Anfangsbaum wird beim Start nie gesichert (IN-3: nur das Beispiel)', async () => {
    const geschrieben: string[] = [];
    const echt = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === 'decidr_autosave') geschrieben.push(v);
      return echt.call(this, k, v);
    });
    await zeige();
    await warte();
    expect(geschrieben.length).toBeGreaterThan(0);
    expect(geschrieben.every((v) => v.includes(BSP.wurzel))).toBe(true);
  });

  it('Autosave da, kein Merker: nichts startet, eigener Baum bleibt, Merker bleibt ungeschrieben (IN-4)', async () => {
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().title).toBe('Mein Baum');
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).toBeNull();
  });

  it('Merker da, kein Autosave: Erststart statt Beispiel (IN-5)', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().title).toBe('Neue Entscheidung');
    expect(document.body.textContent).toContain('Worum geht es?');
  });

  it('Autosave und Merker da: nichts startet', async () => {
    autoSave(eigenerBaum());
    merkeIntroGesehen();
    await zeige();
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().title).toBe('Mein Baum');
  });

  it('nach dem Beenden startet ein erneutes Laden nichts mehr; der Baum bleibt (Akzeptanz)', async () => {
    await zeige();
    await warte();
    await klick(knopf(TEXTE['tour.ueberspringen'])!);
    expect(r().aktiv).toBe(false);
    act(() => root.unmount());
    root = createRoot(host);
    useRundgang.setState({ aktiv: false });
    s().newTree();
    await zeige();
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().title).toBe(TEXTE['beispiel.titel']);
  });
});

describe('IN-7, IN-18, IN-19: Ende des Erstlaufs schreibt den Merker', () => {
  it.each([1, 5, 10])('„Beenden“ in Schritt %i', async (nr) => {
    await zeige();
    await warte();
    for (let i = 1; i < nr; i++) act(() => r().weiter());
    expect(r().schritt).toBe(nr - 1);
    const beenden = nr === 1 ? knopf(TEXTE['tour.ueberspringen']) : nr === 10 ? knopf(TEXTE['tour.behalten']) : knopf(TEXTE['tour.beenden']);
    await klick(beenden!);
    expect(r().aktiv).toBe(false);
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).toBe('{"version":1}');
    expect(s().title).toBe(TEXTE['beispiel.titel']); // Beispiel bleibt stehen
  });

  it('Esc beendet ohne Rückfrage und schreibt den Merker', async () => {
    await zeige();
    await warte();
    await taste('Escape');
    expect(r().aktiv).toBe(false);
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).toBe('{"version":1}');
  });

  it('„Eigene Entscheidung beginnen“ leert den Baum und zeigt den Erststart', async () => {
    await zeige();
    await warte();
    for (let i = 1; i < SCHRITT_ANZAHL; i++) act(() => r().weiter());
    await klick(knopf(TEXTE['tour.eigene'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().nodes).toHaveLength(1);
    expect(s().nodes[0].data.question).toBe('');
    expect(document.body.textContent).toContain('Worum geht es?');
    expect(localStorage.getItem(INTRO_SCHLUESSEL)).toBe('{"version":1}');
  });

  it('Zurück und Weiter stellen die Schritte ein (4: Leiste offen, 5: zu, 7: Auswertung offen)', async () => {
    await zeige();
    await warte();
    for (let i = 0; i < 3; i++) act(() => r().weiter());
    expect(s().selectedEdgeId).toBe(BSP.optMeer);
    act(() => r().weiter());
    expect(s().selectedEdgeId).toBeNull();
    act(() => r().weiter());
    act(() => r().weiter());
    expect(s().auswertungOffen).toBe(true);
    expect(s().auswertungFrageId).toBe(BSP.wurzel);
    act(() => r().weiter());
    expect(s().auswertungOffen).toBe(false);
    act(() => r().zurueck());
    expect(s().auswertungOffen).toBe(true);
  });

  it('IN-15: Solange der Rundgang läuft, ist die App darunter inert', async () => {
    await zeige();
    await warte();
    // E12/SP-33: Die Kopfleiste sperrt sich gruppenweise, nur der Sprachumschalter bleibt bedienbar
    const header = document.querySelector('header')!;
    const inert = document.querySelector('[inert]');
    expect(inert).not.toBeNull();
    expect(inert!.contains(document.querySelector('[data-rundgang]'))).toBe(false);
    for (const k of header.querySelectorAll('input, button:not([data-sprache])')) expect(k.closest('[inert]')).not.toBeNull();
    expect(header.querySelector('[data-sprache]')!.closest('[inert]')).toBeNull();
    expect(document.querySelector('.react-flow, [id="baum-flaeche"]')!.closest('[inert]')).not.toBeNull();
    await taste('Escape');
    expect(header.closest('[inert]')).toBeNull();
    expect(header.querySelector('[inert]')).toBeNull();
  });
});

describe('IN-8: der Merker steht nicht in Datei oder Autosave', () => {
  it('toFileSchema und decidr_autosave kennen kein „intro“', async () => {
    await zeige();
    await warte();
    await taste('Escape');
    await warte();
    expect(JSON.stringify(s().toFileSchema()).toLowerCase()).not.toContain('intro');
    expect(Object.keys(s().toFileSchema()).sort()).toEqual(['createdAt', 'edges', 'nodes', 'title', 'updatedAt', 'version']);
    expect(localStorage.getItem('decidr_autosave')!.toLowerCase()).not.toContain('intro');
    expect(s().toFileSchema().version).toBe(1);
  });
});

describe('IN-30 bis IN-33: Beispielbaum', () => {
  const edge = (id: string) => BEISPIEL_DE.edges.find((e) => e.id === id)!;
  const wertung = (id: string) => berechneWertung(edge(id).data!.pros, edge(id).data!.cons);

  it('Wertungen: Meer +3, Berge +1, Zuhause −1, Ferienwohnung +1, Camping 0', () => {
    expect(wertung(BSP.optMeer)).toMatchObject({ pro: 5, con: 2, gesamt: 3 });
    expect(wertung(BSP.optBerge)).toMatchObject({ pro: 3, con: 2, gesamt: 1 });
    expect(wertung(BSP.optZuhause)).toMatchObject({ pro: 3, con: 4, gesamt: -1 });
    expect(wertung(BSP.optFewo)).toMatchObject({ pro: 2, con: 1, gesamt: 1 });
    expect(wertung(BSP.optCamping)).toMatchObject({ pro: 2, con: 2, gesamt: 0, bewertet: true });
  });

  it('Auswertung der Wurzel: „Ans Meer“ vorne, 2 Punkte vor „In die Berge“', () => {
    const a = auswerten(BSP.wurzel, BEISPIEL_DE.edges);
    expect(a.vorneEdgeId).toBe(BSP.optMeer);
    expect(a.optionen[0].name).toBe('Ans Meer');
    expect(a.optionen[0].wertung - a.optionen[1].wertung).toBe(2);
  });

  it('gültige Datei Version 1, feste IDs, Argumente bsp-a1 bis bsp-a13, keine Farbe, Positionen 0', () => {
    expect(BEISPIEL_DE.version).toBe(1);
    expect(BEISPIEL_DE.nodes).toHaveLength(6);
    expect(BEISPIEL_DE.edges.map((e) => e.id)).toEqual(['bsp-o-meer', 'bsp-o-berge', 'bsp-o-zuhause', 'bsp-o-fewo', 'bsp-o-camping']);
    const argumente = BEISPIEL_DE.edges.flatMap((e) => [...e.data!.pros, ...e.data!.cons]).map((a) => a.id);
    expect(argumente).toEqual(Array.from({ length: 13 }, (_, i) => `bsp-a${i + 1}`));
    for (const n of BEISPIEL_DE.nodes) {
      expect(n.position).toEqual({ x: 0, y: 0 });
      expect(n.data.colorIndex).toBeUndefined();
    }
  });

  it('beispielZumLaden: frische Kopie mit aktueller Zeit, Konstante bleibt unberührt', () => {
    const k = beispielZumLaden();
    expect(k).not.toBe(BEISPIEL_DE);
    expect(k.createdAt).not.toBe('');
    k.nodes[0].data.question = 'geändert';
    expect(BEISPIEL_DE.nodes[0].data.question).toBe(TEXTE['beispiel.wurzel.frage']);
  });
});

describe('IN-43/44: Wiederholung über die Hilfe', () => {
  it('eigener Baum → Rundgang → Beenden in Schritt 4 → Baum gleich, Autosave unverändert', async () => {
    merkeIntroGesehen();
    const eigen = eigenerBaum();
    autoSave(eigen);
    await zeige();
    await warte();
    s().setViewMode('detailed');
    await warte(150); // Auto-Layout der Canvas ist durch
    const vorher = structuredClone({ title: s().title, nodes: s().nodes, edges: s().edges });
    // Zeitstempel ändern sich bei jedem Sichern; der Inhalt zählt
    const inhalt = () => {
      const d = autoRestore()!;
      return { title: d.title, nodes: d.nodes, edges: d.edges };
    };
    const autosaveVorher = inhalt();

    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(knopf(TEXTE['hilfe.rundgang'])!);
    await warte();
    expect(r().aktiv).toBe(true);
    expect(r().modus).toBe('wiederholung');
    expect(s().title).toBe(TEXTE['beispiel.titel']);
    expect(s().viewMode).toBe('normal'); // IN-13
    for (let i = 0; i < 3; i++) act(() => r().weiter());
    await warte();
    expect(inhalt()).toEqual(autosaveVorher);

    await klick(knopf(TEXTE['tour.beenden'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    expect({ title: s().title, nodes: s().nodes, edges: s().edges }).toEqual(vorher);
    expect(s().viewMode).toBe('detailed'); // IN-13: Darstellung wie vorher
    expect(autoRestore()?.title).toBe('Mein Baum');
    expect(r().autosaveAus).toBe(false);
  });

  it('Schritt 10 der Wiederholung: „Fertig“ statt „Eigene Entscheidung“, Text nennt den eigenen Baum', async () => {
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    act(() => r().starteWiederholung());
    for (let i = 1; i < SCHRITT_ANZAHL; i++) act(() => r().weiter());
    expect(knopf(TEXTE['tour.eigene'])).toBeUndefined();
    expect(document.body.textContent).toContain(TEXTE['tour.ende.text.wiederholung']);
    await klick(knopf(TEXTE['tour.fertig'])!);
    expect(s().title).toBe('Mein Baum');
  });

  it('Erststart-Zustand: danach zeigt die Fläche wieder „Worum geht es?“ (IN-48)', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    act(() => r().starteWiederholung());
    await warte();
    expect(document.body.textContent).not.toContain('Worum geht es?');
    await taste('Escape');
    await warte();
    expect(document.body.textContent).toContain('Worum geht es?');
  });
});

describe('IN-40: Hilfe-Knopf', () => {
  it.each([
    ['mit Merker', true],
    ['ohne Merker (Autosave vorhanden)', false],
  ])('öffnet das Fenster %s', async (_name, mitMerker) => {
    if (mitMerker) merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    const k = document.querySelector<HTMLElement>('[data-intro="hilfe"]')!;
    expect(k).not.toBeNull();
    expect(k.getAttribute('aria-label')).toBe(tr('hilfe.knopf'));
    await klick(k);
    const dialog = document.querySelector('[role="dialog"]')!;
    expect(dialog.textContent).toContain(TEXTE['hilfe.rundgang']);
    expect(dialog.textContent).toContain(TEXTE['hilfe.speichern.titel']);
    expect(dialog.textContent).not.toContain(TEXTE['hilfe.auswertung.handy']); // nur am Handy (IN-46)
    expect(document.activeElement).toBe(knopf(TEXTE['hilfe.rundgang']));
    await taste('Escape');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(r().aktiv).toBe(false);
  });

  it('Handy: Zusatz zur Auswertung steht im Fenster', async () => {
    matchMediaMit(true);
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    expect(document.querySelector('[role="dialog"]')!.textContent).toContain(TEXTE['hilfe.auswertung.handy']);
  });

  it('ist der letzte Eintrag der Kopfleiste (im DOM, nicht per CSS `order`: SP-34) und hat nur Symbol und Name am Handy', async () => {
    merkeIntroGesehen();
    matchMediaMit(false, true); // ab 1280 px: eine Zeile, Sprache und Hilfe hinter „Speichern“
    await zeige();
    const header = document.querySelector('header')!;
    const k = header.querySelector('[data-intro="hilfe"]')!;
    const tabfolge = [...header.querySelectorAll('input, button')];
    expect(tabfolge[tabfolge.length - 1]).toBe(k);
    expect(k.classList.contains('md:order-last')).toBe(false);
    expect(k.classList.contains('h-11') && k.classList.contains('w-11')).toBe(true); // 44 × 44 am Handy (IN-39)
    expect(k.getAttribute('title')).toBe(tr('hilfe.knopf.titel'));
  });

  it('Klick auf den Hintergrund schließt (IN-45)', async () => {
    merkeIntroGesehen();
    await zeige();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    const hg = document.querySelector('[data-hilfe-hintergrund]')!;
    await act(() => void hg.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(r().hilfeOffen).toBe(false);
  });
});

describe('IN-30 / IN-55 (h): Ziele der Schritte', () => {
  it.each([false, true])('jedes Ziel der Schritte 2 bis 10 existiert im DOM (Handy: %s)', async (handy) => {
    matchMediaMit(handy);
    await zeige();
    await warte();
    const fehlt: number[] = [];
    for (let i = 1; i < SCHRITT_ANZAHL; i++) {
      act(() => r().weiter());
      await warte(30);
      // Schritt 5 (Beschriftung am Weg): jsdom zeichnet keine Wege, weil React Flow nichts misst;
      // dieses Ziel prüft der Browser-Beleg
      if (i === 4) continue;
      if (!document.querySelector(SCHRITTE[i].ziel!)) fehlt.push(i + 1);
    }
    expect(fehlt).toEqual([]);
  });
});

const tab = (el: Element, shift = false) =>
  act(() => void el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })));
const aktiv = () => document.activeElement;
const kartenKnoepfe = () => [...document.querySelectorAll<HTMLElement>('[data-rundgang] [role="dialog"] button')];

describe('IN-21 bis IN-23, IN-45: Tastatur und Fokus', () => {
  it('Fokus liegt beim Start und bei jedem Schrittwechsel auf dem Hauptknopf (IN-21)', async () => {
    await zeige();
    await warte();
    expect(aktiv()).toBe(knopf(TEXTE['tour.starten']));
    act(() => r().weiter());
    expect(aktiv()).toBe(knopf(TEXTE['tour.weiter']));
    // Fokus wegnehmen, dann Schritt wechseln: der Hauptknopf holt ihn zurück
    act(() => (document.activeElement as HTMLElement).blur());
    act(() => r().weiter());
    expect(aktiv()).toBe(knopf(TEXTE['tour.weiter']));
    act(() => r().zurueck());
    expect(aktiv()).toBe(knopf(TEXTE['tour.weiter']));
    for (let i = r().schritt; i < SCHRITT_ANZAHL - 1; i++) act(() => r().weiter());
    expect(aktiv()).toBe(knopf(TEXTE['tour.eigene']));
  });

  it('Tab und Umschalt+Tab laufen im Kreis durch die Knöpfe der Karte (IN-21)', async () => {
    await zeige();
    await warte();
    act(() => r().weiter()); // Schritt 2: Beenden, Zurück, Weiter
    const k = kartenKnoepfe();
    expect(k).toHaveLength(3);
    act(() => k[2].focus());
    await tab(k[2]);
    expect(aktiv()).toBe(k[0]);
    await tab(k[0], true);
    expect(aktiv()).toBe(k[2]);
    // in der Mitte greift die Falle nicht ein
    act(() => k[1].focus());
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    act(() => void k[1].dispatchEvent(ev));
    expect(ev.defaultPrevented).toBe(false);
  });

  it('I-1: Mausdruck auf Abdunklung, Markierung oder Karte nimmt der Karte den Fokus nicht', async () => {
    await zeige();
    await warte();
    act(() => r().weiter());
    const druck = (el: Element) => {
      const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      act(() => void el.dispatchEvent(e));
      return e.defaultPrevented;
    };
    const wurzel = document.querySelector('[data-rundgang]')!;
    expect(druck(wurzel)).toBe(true); // Abdunklung und Kopfleiste landen auf der Ebene des Rundgangs
    const markierung = document.querySelector('[data-markierung]');
    if (markierung) expect(druck(markierung)).toBe(true);
    expect(druck(document.querySelector('[data-rundgang] [role="dialog"] h2')!)).toBe(true);
    expect(aktiv()).toBe(knopf(TEXTE['tour.weiter']));
  });

  it('Fokus nach dem Ende liegt auf dem Hilfe-Knopf (IN-23)', async () => {
    await zeige();
    await warte();
    await taste('Escape');
    await warte();
    expect(aktiv()).toBe(document.querySelector('[data-intro="hilfe"]'));
  });

  it('Fokus nach dem Ende bleibt, wo ihn ein anderes Feld schon hat (Erststart, IN-19/IN-23)', async () => {
    await zeige();
    await warte();
    for (let i = 1; i < SCHRITT_ANZAHL; i++) act(() => r().weiter());
    await klick(knopf(TEXTE['tour.eigene'])!);
    await warte();
    expect(aktiv()?.tagName).toBe('INPUT');
  });

  it('Esc in der Hilfe schließt und setzt den Fokus auf den Hilfe-Knopf (IN-45)', async () => {
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    expect(aktiv()).toBe(knopf(TEXTE['hilfe.rundgang']));
    await taste('Escape');
    await warte();
    expect(r().hilfeOffen).toBe(false);
    expect(aktiv()).toBe(document.querySelector('[data-intro="hilfe"]'));
  });

  it('Tab läuft in der Hilfe im Kreis (IN-45)', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    const k = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')];
    expect(k.length).toBeGreaterThan(1);
    act(() => k[k.length - 1].focus());
    await tab(k[k.length - 1]);
    expect(aktiv()).toBe(k[0]);
    await tab(k[0], true);
    expect(aktiv()).toBe(k[k.length - 1]);
  });

  it('„Schließen“ in der Hilfe setzt den Fokus ebenfalls auf den Hilfe-Knopf', async () => {
    merkeIntroGesehen();
    await zeige();
    await warte();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    await klick(document.querySelector(`[role="dialog"] [aria-label="${TEXTE['hilfe.schliessen']}"]`)!);
    await warte();
    expect(aktiv()).toBe(document.querySelector('[data-intro="hilfe"]'));
  });
});

describe('IN-22: Dialog und Vorlesen', () => {
  it('Karte ist ein modaler Dialog, benannt über den Titel, mit höflicher Live-Region', async () => {
    await zeige();
    await warte();
    const d = document.querySelector('[data-rundgang] [role="dialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    const titel = document.getElementById(d.getAttribute('aria-labelledby')!)!;
    expect(titel.textContent).toBe(TEXTE['tour.willkommen.titel']);
    expect(d.hasAttribute('aria-label')).toBe(false);
    const live = d.querySelector('[aria-live]')!;
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.contains(titel)).toBe(true);
    expect(live.textContent).toContain(fuelleFortschritt(1));
    act(() => r().weiter());
    expect(live.textContent).toContain(fuelleFortschritt(2));
  });

  it('Hilfe ist ein modaler Dialog mit Titel', async () => {
    merkeIntroGesehen();
    await zeige();
    await klick(document.querySelector('[data-intro="hilfe"]')!);
    const d = document.querySelector('[role="dialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(d.getAttribute('aria-labelledby')!)!.textContent).toBe(TEXTE['hilfe.titel']);
  });
});

const fuelleFortschritt = (n: number) =>
  TEXTE['tour.fortschritt.vorgelesen'].replace('{n}', String(n)).replace('{gesamt}', String(SCHRITT_ANZAHL));

describe('IN-13: Auswertung nach der Wiederholung', () => {
  it('war sie vorher offen, ist sie nach dem Ende wieder offen (und im Rundgang zu)', async () => {
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    act(() => s().oeffneAuswertung());
    act(() => r().starteWiederholung());
    expect(s().auswertungOffen).toBe(false);
    await taste('Escape');
    await warte();
    expect(s().auswertungOffen).toBe(true);
  });
});

describe('I-2: starteWiederholung ist idempotent', () => {
  it('zwei Aufrufe im selben Tick: nach „Beenden“ sind Baum und Auto-Save der eigene Baum', async () => {
    merkeIntroGesehen();
    autoSave(eigenerBaum());
    await zeige();
    await warte();
    act(() => {
      r().starteWiederholung();
      r().starteWiederholung();
    });
    await warte();
    expect(r().modus).toBe('wiederholung');
    expect(r().kopie?.title).toBe('Mein Baum');
    act(() => r().starteWiederholung()); // auch später, mitten im Rundgang
    expect(r().kopie?.title).toBe('Mein Baum');
    await klick(knopf(TEXTE['tour.ueberspringen'])!);
    await warte();
    expect(r().aktiv).toBe(false);
    expect(s().title).toBe('Mein Baum');
    expect(autoRestore()?.title).toBe('Mein Baum');
    expect(autoRestore()?.nodes).toHaveLength(2);
  });

  it('läuft der Erstlauf noch, tut der Aufruf nichts', async () => {
    await zeige();
    await warte();
    act(() => r().starteWiederholung());
    expect(r().modus).toBe('erstlauf');
    expect(r().kopie).toBeNull();
  });
});

describe('R13-K3: Schritt 10', () => {
  it.each([false, true])('drei Knöpfe stehen untereinander, Hauptknopf oben (Handy: %s)', async (handy) => {
    matchMediaMit(handy);
    await zeige();
    await warte();
    for (let i = 1; i < SCHRITT_ANZAHL; i++) act(() => r().weiter());
    const zeile = knopf(TEXTE['tour.eigene'])!.parentElement!;
    expect(zeile.classList.contains('flex-col-reverse')).toBe(true);
    expect(zeile.classList.contains('flex-wrap')).toBe(false);
  });
});
