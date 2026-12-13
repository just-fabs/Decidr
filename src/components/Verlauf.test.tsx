import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import { tr } from '@/i18n';
import App from '@/App';
import { merkeIntroGesehen } from '@/intro/merker';
import { MELDUNG_MS } from '@/components/Meldung';
import { istTextFeld, tasteVon } from '@/utils/tasten';
import { schnappschuss } from '@/utils/verlauf';

/**
 * Rückgängig und Wiederholen in der Oberfläche (jsdom): Kopfleiste, Strg+Z überall und in Textfeldern (LB-45, LB-40),
 * Eingabehilfe (L3), Auto-Save (LB-41), leerer Verlauf nach dem Neuladen (LB-42), Meldung (LB-26 bis LB-31, LB-87),
 * „Neu“ ohne Nachfrage (LB-46), Status-Ansagen (LB-86). Zoom und Lage der Ansicht prüft der Browser-Beleg.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();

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
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  localStorage.clear();
  merkeIntroGesehen(); // sonst startet der Erstlauf mit Beispielbaum (Intro IN-1)
  s().newTree();
  s().leereVerlauf();
  s().schliesseAuswertung();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const zeige = () => act(() => root.render(<App />));
const warte = (ms = 60) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const taste = (el: Element | Document, key: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  act(() => void el.dispatchEvent(e));
  return e;
};
const tippe = (el: HTMLInputElement | HTMLTextAreaElement, wert: string) =>
  act(() => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, wert);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const knopf = (text: string, wurzel: ParentNode = host) =>
  [...wurzel.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
const kopf = (name: string) => host.querySelector<HTMLButtonElement>(`header button[aria-label^="${name}"]`)!;
const autoSave = () => JSON.parse(localStorage.getItem('decidr_autosave') ?? 'null');
const strgZ = (el: Element | Document, init: KeyboardEventInit = {}) => taste(el, 'z', { ctrlKey: true, ...init });

/** Wurzel „Wo hosten?“ mit der Option „Tailnet“ (Folgefrage „Welche Adresse?“) und der Option „Netlify“ */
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
  // jsdom misst nichts: feste Maße und Anschlusspunkte, sonst zeichnet React Flow keine Wege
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
  s().leereVerlauf();
  return { wurzel, a, b };
}

describe('Kopfleiste: Rückgängig und Wiederholen (LB-43, LB-44, LB-88)', () => {
  it('beide Knöpfe stehen nach dem Titelfeld; bei leerem Verlauf sind sie gesperrt (disabled)', () => {
    baum();
    zeige();
    const header = host.querySelector('header')!;
    const titel = header.querySelector<HTMLInputElement>('input[aria-label="Titel der Entscheidung"]')!;
    const r = kopf('Rückgängig');
    const w = kopf('Wiederholen');
    expect(r.disabled).toBe(true);
    expect(w.disabled).toBe(true);
    // Reihenfolge im Dokument: Titel, Rückgängig, Wiederholen, Auswertung, Neu, Laden, Speichern
    const alle = [...header.querySelectorAll('input, button')];
    expect(alle.indexOf(titel)).toBeLessThan(alle.indexOf(r));
    expect(alle.indexOf(r)).toBeLessThan(alle.indexOf(w));
    expect(alle.indexOf(w)).toBeLessThan(alle.indexOf(knopf('Auswertung', header)!));
    expect(r.getAttribute('aria-label')).toBe('Rückgängig');
  });

  it('aktiv nennt der Name den Schritt; Titel mit Kürzel (Strg+Z bzw. Strg+Umschalt+Z)', () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    const r = kopf('Rückgängig');
    expect(r.disabled).toBe(false);
    expect(r.getAttribute('aria-label')).toBe('Rückgängig: Option angelegt');
    expect(r.title).toBe('Rückgängig: Option angelegt (Strg+Z)');
    expect(kopf('Wiederholen').disabled).toBe(true);
    klick(r);
    const w = kopf('Wiederholen');
    expect(w.disabled).toBe(false);
    expect(w.getAttribute('aria-label')).toBe('Wiederholen: Option angelegt');
    expect(w.title).toBe('Wiederholen: Option angelegt (Strg+Umschalt+Z)');
    expect(kopf('Rückgängig').disabled).toBe(true);
  });

  it('am Mac steht ⌘Z bzw. ⌘⇧Z im Titel', () => {
    const { wurzel } = baum();
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    try {
      zeige();
      act(() => void s().addOption(wurzel));
      expect(kopf('Rückgängig').title).toBe('Rückgängig: Option angelegt (⌘Z)');
      klick(kopf('Rückgängig'));
      expect(kopf('Wiederholen').title).toBe('Wiederholen: Option angelegt (⌘⇧Z)');
    } finally {
      Object.defineProperty(navigator, 'platform', { value: '', configurable: true });
    }
  });

  it('gesperrte Knöpfe sind graue Schrift, ohne Fläche beim Überfahren (LB-44)', () => {
    baum();
    zeige();
    expect(kopf('Rückgängig').className).toContain('disabled:text-[#858585]');
    expect(kopf('Rückgängig').className).toContain('disabled:hover:bg-transparent');
  });

  it('Klick auf Rückgängig und Wiederholen wirkt wie das Kürzel', () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    expect(s().edges).toHaveLength(3);
    klick(kopf('Rückgängig'));
    expect(s().edges).toHaveLength(2);
    klick(kopf('Wiederholen'));
    expect(s().edges).toHaveLength(3);
  });
});

describe('Strg+Z überall (LB-45) und mitten in der Eingabe (LB-40)', () => {
  it('Strg+Z, Strg+Umschalt+Z und Strg+Y; ⌘ wirkt gleich; die App nimmt die Taste dem Browser ab', () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    act(() => s().clearSelection());
    const e1 = strgZ(document.body);
    expect(e1.defaultPrevented).toBe(true);
    expect(s().edges).toHaveLength(2);
    const e2 = strgZ(document.body, { shiftKey: true });
    expect(e2.defaultPrevented).toBe(true);
    expect(s().edges).toHaveLength(3);
    taste(document.body, 'z', { metaKey: true });
    expect(s().edges).toHaveLength(2);
    taste(document.body, 'y', { ctrlKey: true });
    expect(s().edges).toHaveLength(3);
    taste(document.body, 'z', { metaKey: true, shiftKey: true });
    // nichts mehr zu wiederholen: nichts geschieht, die Taste ist trotzdem genommen
    expect(s().edges).toHaveLength(3);
  });

  it('bei leerem Verlauf geschieht nichts', () => {
    baum();
    zeige();
    const vorher = JSON.stringify([s().nodes, s().edges]);
    strgZ(document.body);
    expect(JSON.stringify([s().nodes, s().edges])).toBe(vorher);
  });

  it('ohne Strg/⌘ oder mit Alt geschieht nichts', () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    taste(document.body, 'z');
    taste(document.body, 'z', { ctrlKey: true, altKey: true });
    taste(document.body, 'y', { ctrlKey: true, shiftKey: true });
    expect(s().edges).toHaveLength(3);
  });

  it('in einem Textfeld: die laufende Eingabe wird sofort zurückgenommen, das Feld zeigt den Text von vorher, der Fokus bleibt', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    act(() => feld.focus());
    tippe(feld, 'Wo hosten? Und');
    tippe(feld, 'Wo hosten? Und wie?');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Frage geändert']);
    const e = strgZ(feld);
    expect(e.defaultPrevented).toBe(true);
    expect(feld.value).toBe('Wo hosten?');
    expect(document.activeElement).toBe(feld);
    // LB-39: die Leiste bleibt offen und zeigt den neuen Stand
    expect(s().selectedNodeId).toBe(wurzel);
    strgZ(feld, { shiftKey: true });
    expect(feld.value).toBe('Wo hosten? Und wie?');
    expect(document.activeElement).toBe(feld);
  });

  it('in einem Textfeld: erst Fokus weg, dann ein neuer Schritt', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    act(() => feld.focus());
    tippe(feld, 'A');
    act(() => feld.blur());
    act(() => feld.focus());
    tippe(feld, 'AB');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Frage geändert', 'Frage geändert']);
    strgZ(feld);
    expect(feld.value).toBe('A');
  });

  it('der Titel ist ein Feld wie jedes andere (Titel geändert)', () => {
    baum();
    zeige();
    const titel = host.querySelector<HTMLInputElement>('header input')!;
    act(() => titel.focus());
    tippe(titel, 'Neu 1');
    tippe(titel, 'Neu 12');
    expect(kopf('Rückgängig').getAttribute('aria-label')).toBe('Rückgängig: Titel geändert');
    strgZ(titel);
    expect(titel.value).toBe('Neue Entscheidung');
  });
});

describe('Eingabehilfe: Tottasten und IME (L3)', () => {
  it('während einer laufenden Eingabe mit Eingabehilfe fängt die App Strg+Z nicht ab', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    act(() => feld.focus());
    tippe(feld, 'Wo hosten? ä');
    // isComposing am Ereignis (Chromium: auch keyCode 229)
    const a = strgZ(feld, { isComposing: true });
    expect(a.defaultPrevented).toBe(false);
    const b = taste(feld, 'z', { ctrlKey: true, keyCode: 229 });
    expect(b.defaultPrevented).toBe(false);
    expect(feld.value).toBe('Wo hosten? ä');
    expect(s().verlauf.zurueck).toHaveLength(1);
  });

  it('zwischen compositionstart und compositionend (isComposing am Ereignis) wird nichts abgefangen, danach wieder', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    act(() => feld.focus());
    tippe(feld, 'Wo hosten? x');
    act(() => void feld.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    expect(strgZ(feld, { isComposing: true }).defaultPrevented).toBe(false);
    expect(feld.value).toBe('Wo hosten? x');
    act(() => void feld.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    expect(strgZ(feld).defaultPrevented).toBe(true);
    expect(feld.value).toBe('Wo hosten?');
  });

  it('Entf und Rücktaste während der Eingabehilfe löschen nichts', () => {
    const e = { key: 'Backspace', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, isComposing: true, keyCode: 229, target: document.body };
    expect(tasteVon(e)).toBeNull();
    expect(tasteVon({ ...e, isComposing: false, keyCode: 8 })).toBe('loeschen');
  });

  it('tasteVon: Kürzel und Textfelder', () => {
    const basis = { key: 'z', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, isComposing: false, keyCode: 90, target: document.body };
    expect(tasteVon(basis)).toBe('rueckgaengig');
    expect(tasteVon({ ...basis, key: 'Z', shiftKey: true })).toBe('wiederholen');
    expect(tasteVon({ ...basis, key: 'y' })).toBe('wiederholen');
    expect(tasteVon({ ...basis, ctrlKey: false, metaKey: true })).toBe('rueckgaengig');
    expect(tasteVon({ ...basis, key: 'a' })).toBeNull();
    const feld = document.createElement('input');
    expect(istTextFeld(feld)).toBe(true);
    expect(istTextFeld(document.createElement('textarea'))).toBe(true);
    expect(istTextFeld(document.createElement('select'))).toBe(true);
    const knopfEl = document.createElement('button');
    expect(istTextFeld(knopfEl)).toBe(false);
    const haken = document.createElement('input');
    haken.type = 'checkbox';
    expect(istTextFeld(haken)).toBe(false);
    expect(tasteVon({ ...basis, key: 'Delete', ctrlKey: false, target: feld })).toBeNull();
    expect(tasteVon({ ...basis, key: 'Delete', ctrlKey: false, target: knopfEl })).toBe('loeschen');
  });
});

describe('Auto-Save und Neuladen (LB-41, LB-42)', () => {
  it('Rückgängig und Wiederholen speichern sofort den gezeigten Stand in die Browser-Sicherung', async () => {
    const { wurzel } = baum();
    zeige();
    await warte();
    act(() => void s().addOption(wurzel));
    await warte();
    expect(autoSave().edges).toHaveLength(3);
    klick(kopf('Rückgängig'));
    expect(autoSave().edges).toHaveLength(2);
    expect(autoSave().edges.map((e: { data: { label: string } }) => e.data.label)).toEqual(['Tailnet', 'Netlify']);
    klick(kopf('Wiederholen'));
    expect(autoSave().edges).toHaveLength(3);
  });

  it('Titel nach Rückgängig steht in der Sicherung', async () => {
    baum();
    zeige();
    await warte();
    const titel = host.querySelector<HTMLInputElement>('header input')!;
    act(() => titel.focus());
    tippe(titel, 'Geändert');
    expect(autoSave().title).toBe('Geändert');
    strgZ(titel);
    expect(autoSave().title).toBe('Neue Entscheidung');
  });

  it('die Sicherung enthält keinen Verlauf', async () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    await warte();
    const roh = localStorage.getItem('decidr_autosave')!;
    expect(Object.keys(JSON.parse(roh)).sort()).toEqual(['createdAt', 'edges', 'nodes', 'title', 'updatedAt', 'version']);
    expect(roh).not.toMatch(/verlauf|zurueck|meldung/);
  });

  it('nach dem Neuladen ist der Verlauf leer und beide Knöpfe sind gesperrt', async () => {
    const { wurzel } = baum();
    zeige();
    act(() => void s().addOption(wurzel));
    await warte();
    const gesichert = localStorage.getItem('decidr_autosave')!;
    // „Neuladen“: neue Seite, nur die Sicherung bleibt
    act(() => root.unmount());
    s().newTree();
    s().leereVerlauf();
    localStorage.setItem('decidr_autosave', gesichert);
    root = createRoot(host);
    zeige();
    await warte();
    expect(s().edges).toHaveLength(3);
    expect(s().verlauf.zurueck).toHaveLength(0);
    expect(kopf('Rückgängig').disabled).toBe(true);
    expect(kopf('Wiederholen').disabled).toBe(true);
  });
});

describe('Argumente und Gewicht über die Leiste (LB-35)', () => {
  it('Argument anlegen, Text, Gewicht, entfernen: je ein Schritt mit dem Namen aus der Tabelle', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    const aside = host.querySelector('aside')!;
    const letzter = () => kopf('Rückgängig').getAttribute('aria-label');
    klick(knopf('Argument dafür', aside)!);
    expect(letzter()).toBe('Rückgängig: Argument angelegt');
    const feld = aside.querySelector<HTMLInputElement>('input[placeholder="Was spricht dafür?"]')!;
    act(() => feld.focus());
    tippe(feld, 'S');
    tippe(feld, 'Sonne');
    expect(letzter()).toBe('Rückgängig: Argument geändert');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Argument angelegt', 'Argument geändert']);
    act(() => feld.blur());
    klick(aside.querySelector<HTMLElement>('[role="radio"][aria-checked="false"]')!);
    expect(letzter()).toBe('Rückgängig: Gewicht geändert');
    klick(aside.querySelector<HTMLElement>('button[aria-label^="Argument „Sonne“ entfernen"]')!);
    expect(letzter()).toBe('Rückgängig: Argument entfernt');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual([
      'Argument angelegt',
      'Argument geändert',
      'Gewicht geändert',
      'Argument entfernt',
    ]);
    // alles zurück bis vor das Anlegen
    while (!kopf('Rückgängig').disabled) klick(kopf('Rückgängig'));
    expect(s().edges.find((e) => e.id === a.edgeId)!.data!.pros).toEqual([]);
  });

  it('Farbe: ein Klick ist ein Schritt für die Frage und alles dahinter', async () => {
    const { a } = baum();
    s().selectNode(a.nodeId);
    zeige();
    await warte();
    klick(host.querySelector<HTMLElement>('aside button[aria-label="Grün"]')!);
    expect(kopf('Rückgängig').getAttribute('aria-label')).toBe('Rückgängig: Farbe geändert');
    expect(s().nodes.find((n) => n.id === a.nodeId)!.data.colorIndex).toBe(2);
    klick(kopf('Rückgängig'));
    expect(s().nodes.find((n) => n.id === a.nodeId)!.data.colorIndex).toBeUndefined();
  });
});

describe('Meldung statt Dialog (LB-26 bis LB-31, LB-87)', () => {
  const meldung = () => host.querySelector<HTMLElement>('[data-meldung]');

  it('„Option löschen“: kein Dialog, Meldung unten mit „Rückgängig“, Fokus darauf, Leiste zu', async () => {
    const { b } = baum();
    s().selectEdge(b.edgeId);
    zeige();
    await warte();
    const confirm = vi.spyOn(window, 'confirm');
    klick(knopf('Option löschen', host.querySelector('aside')!)!);
    await warte();
    expect(confirm).not.toHaveBeenCalled();
    expect(s().selectedEdgeId).toBeNull();
    expect(meldung()!.textContent).toContain('Option „Netlify“ gelöscht.');
    const r = knopf('Rückgängig', meldung()!)!;
    expect(r).toBeDefined();
    expect(document.activeElement).toBe(r);
    // LB-28: 480 px breit am Rechner, weder Rot noch Dialog
    expect(meldung()!.className).toContain('max-w-[480px]');
    expect(meldung()!.className).toContain('bg-aw-gedrueckt');
    expect(meldung()!.className).not.toMatch(/rose|red/);
  });

  it('„Rückgängig“ in der Meldung nimmt das Löschen zurück und schließt die Meldung', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    const vorher = JSON.stringify(schnappschuss(s()));
    klick(knopf('Option löschen', host.querySelector('aside')!)!);
    await warte();
    expect(s().edges).toHaveLength(1);
    klick(knopf('Rückgängig', meldung()!)!);
    await warte();
    expect(meldung()).toBeNull();
    expect(s().edges).toHaveLength(2);
    expect(JSON.stringify(schnappschuss(s()))).toBe(vorher);
  });

  it('Esc schließt die Meldung; der Fokus geht auf die Frage, von der die gelöschte Option ausging (LB-87)', async () => {
    const { wurzel, b } = baum();
    s().selectEdge(b.edgeId);
    zeige();
    await warte();
    klick(knopf('Option löschen', host.querySelector('aside')!)!);
    await warte();
    const frage = host.querySelector<HTMLElement>(`.react-flow__node[data-id="${wurzel}"]`)!;
    expect(frage).not.toBeNull();
    taste(document.activeElement!, 'Escape');
    await warte();
    expect(meldung()).toBeNull();
    expect(document.activeElement).toBe(frage);
  });

  it('nach „Frage löschen“ geht der Fokus beim Schließen auf die Option davor', async () => {
    const { a } = baum();
    s().selectNode(a.nodeId);
    zeige();
    await warte();
    klick(knopf('Frage löschen', host.querySelector('aside')!)!);
    await warte();
    expect(meldung()!.textContent).toContain('Frage „Welche Adresse?“ gelöscht.');
    taste(document.activeElement!, 'Escape');
    await warte();
    const option = host.querySelector<HTMLElement>(`.react-flow__edge[data-id="${a.edgeId}"]`)!;
    expect(option).not.toBeNull();
    expect(document.activeElement).toBe(option);
  });

  it('der nächste Schritt schließt die Meldung sofort; es gibt höchstens eine', async () => {
    const { wurzel, a, b } = baum();
    zeige();
    await warte();
    act(() => s().deleteOption(a.edgeId));
    expect(host.querySelectorAll('[data-meldung]')).toHaveLength(1);
    act(() => s().deleteOption(b.edgeId));
    expect(host.querySelectorAll('[data-meldung]')).toHaveLength(1);
    expect(meldung()!.textContent).toContain('Netlify');
    act(() => s().faerbe(wurzel, 2));
    expect(meldung()).toBeNull();
  });

  it('steht 8 Sekunden; die Zeit läuft nicht, solange die Maus darüber ist oder ein Element darin den Fokus hat (LB-29)', async () => {
    const { a } = baum();
    zeige();
    await warte();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    act(() => s().deleteOption(a.edgeId));
    // Fokus liegt auf dem Knopf (LB-87): die Zeit steht
    expect(document.activeElement?.textContent).toContain('Rückgängig');
    act(() => void vi.advanceTimersByTime(MELDUNG_MS * 3));
    expect(meldung()).not.toBeNull();
    // Fokus weg: jetzt läuft die Zeit
    act(() => (document.activeElement as HTMLElement).blur());
    act(() => void vi.advanceTimersByTime(MELDUNG_MS - 100));
    expect(meldung()).not.toBeNull();
    // Maus darauf: Pause; nach dem Verlassen läuft der Rest
    act(() => void meldung()!.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    act(() => void vi.advanceTimersByTime(MELDUNG_MS * 2));
    expect(meldung()).not.toBeNull();
    act(() => void meldung()!.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })));
    act(() => void vi.advanceTimersByTime(50));
    expect(meldung()).not.toBeNull();
    act(() => void vi.advanceTimersByTime(100));
    expect(meldung()).toBeNull();
    // Rückgängig geht weiter über die Kopfleiste
    expect(kopf('Rückgängig').disabled).toBe(false);
  });

  it('ohne Berührung verschwindet sie nach genau 8 Sekunden', async () => {
    baum();
    zeige();
    await warte();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    act(() => s().neuBeginnen());
    expect(meldung()).not.toBeNull();
    act(() => void vi.advanceTimersByTime(MELDUNG_MS - 1));
    expect(meldung()).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(meldung()).toBeNull();
  });
});

describe('„Neu“ ohne Nachfrage (LB-46, F2 = A)', () => {
  it('beginnt sofort neu, ohne Browser-Dialog, zeigt „Neuer Baum begonnen.“ mit „Rückgängig“; Rückgängig bringt den Baum zurück', async () => {
    baum();
    zeige();
    await warte();
    const confirm = vi.spyOn(window, 'confirm');
    // Messwerte (measured, width, height) misst React Flow beim Zeichnen neu; sie gehören nicht zum Verlauf (L2)
    const vorher = JSON.stringify(schnappschuss(s()));
    klick(host.querySelector<HTMLElement>('header button[title="Neu"]')!);
    await warte();
    expect(confirm).not.toHaveBeenCalled();
    expect(s().nodes).toHaveLength(1);
    const m = host.querySelector<HTMLElement>('[data-meldung="neu"]')!;
    expect(m.textContent).toContain('Neuer Baum begonnen.');
    klick(knopf('Rückgängig', m)!);
    await warte();
    expect(host.querySelector('[data-meldung]')).toBeNull();
    expect(JSON.stringify(schnappschuss(s()))).toBe(vorher);
    expect(s().title).toBe('Neue Entscheidung');
    expect(s().nodes).toHaveLength(3);
  });

  it('der Fokus springt bei „Neu“ nicht in die Meldung (am Erststart liegt er im Feld, LB-63)', async () => {
    baum();
    zeige();
    await warte();
    const neu = host.querySelector<HTMLButtonElement>('header button[title="Neu"]')!;
    act(() => neu.focus());
    klick(neu);
    await warte();
    expect(host.querySelector('[data-meldung="neu"]')).not.toBeNull();
    expect(document.activeElement?.closest('[data-meldung]')).toBeNull();
    expect(document.activeElement?.tagName).toBe('INPUT');
  });
});

describe('Status-Ansagen (LB-86)', () => {
  const status = () => host.querySelector('[role="status"]')!;

  it('der Bereich ist dauerhaft da, auch ohne Meldung', () => {
    baum();
    zeige();
    expect(status()).not.toBeNull();
    expect(status().getAttribute('aria-live')).toBe('polite');
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(1);
  });

  it('liest „Option angelegt“, die Meldung beim Löschen, „Rückgängig: …“ und „Wiederholen: …“ vor', async () => {
    const { wurzel, b } = baum();
    zeige();
    await warte();
    act(() => void s().addOption(wurzel));
    expect(status().textContent!.trim()).toBe('Option angelegt');
    act(() => s().deleteOption(b.edgeId));
    expect(status().textContent!.trim()).toBe('Option „Netlify“ gelöscht.');
    klick(kopf('Rückgängig'));
    expect(status().textContent!.trim()).toBe('Rückgängig: Option gelöscht');
    klick(kopf('Wiederholen'));
    expect(status().textContent!.trim()).toBe('Wiederholen: Option gelöscht');
    act(() => s().neuBeginnen());
    expect(status().textContent!.trim()).toBe('Neuer Baum begonnen.');
  });

  it('gesperrte Knöpfe werden mit Tab übersprungen: disabled statt nur grau (LB-88)', () => {
    baum();
    zeige();
    expect(kopf('Rückgängig').hasAttribute('disabled')).toBe(true);
    expect(kopf('Wiederholen').hasAttribute('disabled')).toBe(true);
  });
});
