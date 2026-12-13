/// <reference types="node" />
import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import { tr } from '@/i18n';
import App from '@/App';
import { merkeIntroGesehen } from '@/intro/merker';
import { readFileSync } from 'node:fs';

/**
 * Abläufe von „Leichter bauen“ Schritt 2 im Browser-ähnlichen Aufbau (jsdom): die ganze App mit React Flow,
 * Leiste bzw. Blatt, Erststart. jsdom misst nichts; Tippflächen und Lage prüft der Browser-Beleg.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();

function matchMediaMit(handy: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: handy && query.includes('max-width: 767px'),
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
  merkeIntroGesehen(); // sonst startet der Erstlauf mit Beispielbaum (Intro IN-1)
  matchMediaMit(false);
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
const warte = (ms = 60) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const taste = (el: Element | Document, key: string, init: KeyboardEventInit = {}) =>
  act(() => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })));
const tippe = (el: HTMLInputElement | HTMLTextAreaElement, wert: string) =>
  act(() => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, wert);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
const knopf = (text: string, wurzel: ParentNode = host) =>
  [...wurzel.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
/**
 * Wie ein Browser: Ist `keydown` nicht abgebrochen, wirkt die Taste auf das Element, das danach den Fokus hat
 * (Enter im mehrzeiligen Feld = Zeilenumbruch, Leertaste = Leerzeichen). jsdom tut das nicht von selbst.
 */
const druecke = async (el: Element, key: 'Enter' | ' ') => {
  const ereignis = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => void el.dispatchEvent(ereignis));
  await warte();
  const ziel = document.activeElement;
  if (!ereignis.defaultPrevented && (ziel instanceof HTMLTextAreaElement || ziel instanceof HTMLInputElement)) {
    if (key === ' ' || ziel instanceof HTMLTextAreaElement) tippe(ziel, ziel.value + (key === ' ' ? ' ' : '\n'));
  }
  return ereignis;
};
const autoSave = () => localStorage.getItem('decidr_autosave') ?? '';
const knoten = (id: string) => host.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`)!;
const weg = (id: string) => host.querySelector<HTMLElement>(`.react-flow__edge[data-id="${id}"]`)!;

/** jsdom misst nichts: feste Maße und Anschlusspunkte, sonst zeichnet React Flow keine Wege */
function messe() {
  act(() =>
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
    ),
  );
}

/** Wurzel „Wo hosten?“ mit zwei Optionen: eine zur echten Folgefrage, eine zum Platzhalter */
function baum() {
  s().newTree();
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: 'Wo hosten?' });
  s().setTitle('Hosting');
  const a = s().addOption(wurzel);
  s().updateEdge(a.edgeId, { label: 'Tailnet' });
  s().updateNode(a.nodeId, { question: 'Welche Adresse?' });
  const b = s().addOption(wurzel);
  s().updateEdge(b.edgeId, { label: 'Netlify' });
  s().clearSelection();
  s().fokusErledigt();
  s().sichtErledigt();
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
  return { wurzel, a, b };
}

describe('Baum: „+ Option hinzufügen“ und „+ Folgefrage“ (LB-1, LB-2, LB-12)', () => {
  it('jede echte Frage hat unten „Option hinzufügen“, der Platzhalter nicht; das runde Plus ist weg', () => {
    const { wurzel, a, b } = baum();
    zeige();
    for (const id of [wurzel, a.nodeId]) {
      expect(knopf('Option hinzufügen', knoten(id))).toBeDefined();
    }
    expect(knopf('Option hinzufügen', knoten(b.nodeId))).toBeUndefined();
    expect(knoten(b.nodeId).textContent).toContain('Folgefrage');
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).not.toBeNull();
    expect(host.querySelector('[title="Option hinzufügen"], [aria-label="Option hinzufügen"]')).toBeNull();
  });

  it('„Option hinzufügen“ steht immer da (nicht nur beim Überfahren), der Platzhalter ist am Handy 44 px hoch (R10-K1)', () => {
    const { wurzel, b } = baum();
    zeige();
    const k = knopf('Option hinzufügen', knoten(wurzel))!;
    expect(k.className).not.toMatch(/\bhidden\b/);
    expect(k.className).not.toContain('group-hover');
    expect(k.className).toContain('max-md:h-11');
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')!.className).toContain('max-md:h-11');
  });

  it('in allen drei Darstellungen sichtbar (Kurz, Normal, Alles)', () => {
    const { wurzel } = baum();
    zeige();
    for (const modus of ['simple', 'normal', 'detailed'] as const) {
      act(() => s().setViewMode(modus));
      expect(knopf('Option hinzufügen', knoten(wurzel))).toBeDefined();
    }
  });

  it('Klick legt genau eine Option an, wählt sie, öffnet die Leiste mit dem Cursor im Namen (LB-3, LB-4)', async () => {
    const { wurzel } = baum();
    zeige();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    expect(s().edges).toHaveLength(3);
    const neu = s().edges[2];
    messe();
    expect(s().selectedEdgeId).toBe(neu.id);
    const aside = host.querySelector('aside')!;
    expect(aside.hasAttribute('inert')).toBe(false);
    expect(aside.querySelector('h2')!.textContent).toBe('Option');
    const name = aside.querySelector<HTMLInputElement>('input[placeholder="Wie heißt die Option?"]')!;
    expect(name.value).toBe('');
    expect(document.activeElement).toBe(name);
    // im Baum steht bis zur Eingabe „Option ohne Namen“ (LB-5)
    expect(weg(neu.id).textContent).toContain('Option ohne Namen');
  });

  it('Enter im Namen schließt die Leiste und setzt den Fokus auf „Option hinzufügen“ derselben Frage (LB-7)', async () => {
    const { wurzel } = baum();
    zeige();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    const name = host.querySelector<HTMLInputElement>('aside input[placeholder="Wie heißt die Option?"]')!;
    tippe(name, 'Cloudflare');
    taste(name, 'Enter');
    await warte();
    expect(s().selectedEdgeId).toBeNull();
    expect(s().edges[2].data!.label).toBe('Cloudflare');
    expect(document.activeElement).toBe(knopf('Option hinzufügen', knoten(wurzel)));
    // Enter, Name, Enter, Name … legt mehrere Optionen nacheinander an
    klick(document.activeElement!);
    await warte();
    expect(s().edges).toHaveLength(4);
    expect(document.activeElement).toBe(host.querySelector('aside input[placeholder="Wie heißt die Option?"]'));
  });

  it('Esc nach „Option hinzufügen“ bringt den Fokus zurück auf diesen Knopf (LB-74)', async () => {
    const { wurzel } = baum();
    zeige();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    taste(document.activeElement!, 'Escape');
    await warte();
    expect(s().selectedEdgeId).toBeNull();
    expect(document.activeElement).toBe(knopf('Option hinzufügen', knoten(wurzel)));
  });

  it('der Knopf in der Leiste „Frage“ tut dasselbe (LB-6)', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    const aside = host.querySelector('aside')!;
    klick(knopf('Option hinzufügen', aside)!);
    await warte();
    expect(s().edges).toHaveLength(3);
    expect(s().selectedEdgeId).toBe(s().edges[2].id);
    expect(document.activeElement).toBe(aside.querySelector('input[placeholder="Wie heißt die Option?"]'));
  });

  it('Baum ändert sich nicht, nur weil man die Leiste öffnet: Platzhalter bleibt Platzhalter', () => {
    const { b } = baum();
    zeige();
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).not.toBeNull();
  });
});

describe('Folgefrage auf Wunsch (LB-13 bis LB-16)', () => {
  it('Klick auf „+ Folgefrage“ wählt den Platzhalter, zeigt ihn als Karte und setzt den Cursor ins leere Feld „Frage“', async () => {
    const { b } = baum();
    zeige();
    klick(knoten(b.nodeId).querySelector('[data-platzhalter]')!);
    await warte();
    expect(s().selectedNodeId).toBe(b.nodeId);
    const aside = host.querySelector('aside')!;
    expect(aside.querySelector('h2')!.textContent).toBe('Frage');
    const feld = aside.querySelector<HTMLTextAreaElement>('textarea[placeholder="Wie lautet die Frage?"]')!;
    expect(document.activeElement).toBe(feld);
    expect(feld.value).toBe('');
    // LB-14: solange gewählt, als Fragekarte „Frage ohne Text“
    expect(knoten(b.nodeId).textContent).toContain('Frage ohne Text');
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).toBeNull();
    // noch keine Änderung (LB-13): nichts gespeichert, was vorher nicht da war
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data).toEqual({ question: '', remark: '' });
  });

  it('abgewählt, ohne etwas einzugeben: wieder „+ Folgefrage“ (LB-14)', async () => {
    const { b } = baum();
    zeige();
    klick(knoten(b.nodeId).querySelector('[data-platzhalter]')!);
    await warte();
    act(() => s().clearSelection());
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).not.toBeNull();
  });

  it('mit Text wird daraus eine Fragekarte, die bleibt (LB-18 f)', async () => {
    const { b } = baum();
    zeige();
    klick(knoten(b.nodeId).querySelector('[data-platzhalter]')!);
    await warte();
    tippe(host.querySelector<HTMLTextAreaElement>('aside textarea')!, 'Welcher Anbieter?');
    act(() => s().clearSelection());
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).toBeNull();
    expect(knoten(b.nodeId).textContent).toContain('Welcher Anbieter?');
    expect(knopf('Option hinzufügen', knoten(b.nodeId))).toBeDefined();
  });

  it('alter Text „Neue Frage“: Feld zeigt leer, gespeichert bleibt der Text, bis man etwas eingibt; die erste Eingabe ersetzt ihn (LB-15)', async () => {
    const { b } = baum();
    s().updateNode(b.nodeId, { question: 'Neue Frage' });
    zeige();
    expect(knoten(b.nodeId).querySelector('[data-platzhalter]')).not.toBeNull();
    klick(knoten(b.nodeId).querySelector('[data-platzhalter]')!);
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    expect(feld.value).toBe('');
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('Neue Frage');
    tippe(feld, 'W');
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('W');
  });

  it('die Leiste der Option bietet „+ Folgefrage“ bzw. „Zur Folgefrage: {Text}“ (LB-16)', async () => {
    const { a, b } = baum();
    s().selectEdge(b.edgeId);
    zeige();
    const aside = host.querySelector('aside')!;
    expect(aside.textContent).toContain('Folgefrage');
    klick(knopf('Folgefrage', aside)!);
    await warte();
    expect(s().selectedNodeId).toBe(b.nodeId);
    expect(document.activeElement).toBe(aside.querySelector('textarea'));

    act(() => s().selectEdge(a.edgeId));
    const zur = knopf('Zur Folgefrage: Welche Adresse?', aside)!;
    expect(zur).toBeDefined();
    klick(zur);
    expect(s().selectedNodeId).toBe(a.nodeId);
  });
});

describe('Löschen: Option und Frage getrennt, ohne Dialog, mit Meldung (LB-22, LB-23, LB-24, LB-26 bis LB-28)', () => {
  it('„Option löschen“ in der Leiste einer Option: sofort weg samt Ziel und allem dahinter, ohne Browser-Dialog', () => {
    const { wurzel, a } = baum();
    s().addOption(a.nodeId);
    s().selectEdge(a.edgeId);
    zeige();
    const aside = host.querySelector('aside')!;
    expect(knopf('Frage löschen', aside)).toBeUndefined();
    const confirm = vi.spyOn(window, 'confirm');
    klick(knopf('Option löschen', aside)!);
    expect(confirm).not.toHaveBeenCalled();
    expect(s().edges.map((e) => e.data!.label)).toEqual(['Netlify']);
    expect(s().nodes.find((n) => n.id === a.nodeId)).toBeUndefined();
    expect(s().nodes.find((n) => n.id === wurzel)).toBeDefined();
    expect(s().selectedEdgeId).toBeNull();
    // LB-27: Meldung mit dem Namen und der Zahl der Folgefragen
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Option „Tailnet“ und 1 Folgefrage gelöscht.');
  });

  it('Meldung einer Option mit Platzhalter nennt keine Folgefrage', () => {
    const { b } = baum();
    s().selectEdge(b.edgeId);
    zeige();
    klick(knopf('Option löschen', host.querySelector('aside')!)!);
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Option „Netlify“ gelöscht.');
  });

  it('„Frage löschen“: die Option davor bleibt und bekommt wieder „+ Folgefrage“', async () => {
    const { a } = baum();
    s().addOption(a.nodeId);
    s().selectNode(a.nodeId);
    zeige();
    const aside = host.querySelector('aside')!;
    expect(s().edges).toHaveLength(3);
    klick(knopf('Frage löschen', aside)!);
    // die Option davor bleibt (a), die Option dahinter ist weg
    expect(s().edges.map((e) => e.id)).toEqual([a.edgeId, expect.any(String)]);
    expect(s().edges).toHaveLength(2);
    expect(s().selectedNodeId).toBeNull();
    await warte();
    expect(knoten(a.nodeId).querySelector('[data-platzhalter]')).not.toBeNull();
    expect(weg(a.edgeId)).not.toBeNull();
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Frage „Welche Adresse?“ gelöscht.');
  });

  it('die Wurzel hat keinen Knopf „Frage löschen“, ein Platzhalter auch nicht', () => {
    const { wurzel, b } = baum();
    s().selectNode(wurzel);
    zeige();
    const aside = host.querySelector('aside')!;
    expect(knopf('Frage löschen', aside)).toBeUndefined();
    act(() => s().selectNode(b.nodeId));
    expect(knopf('Frage löschen', aside)).toBeUndefined();
  });
});

describe('Tastatur (LB-82, N-7) und Entf/Rücktaste (L5, LB-32)', () => {
  it('Enter auf einer Frage öffnet die Leiste mit dem Cursor im ersten Feld', async () => {
    const { wurzel } = baum();
    zeige();
    taste(knoten(wurzel), 'Enter');
    await warte();
    expect(s().selectedNodeId).toBe(wurzel);
    expect(host.querySelector('aside')!.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(host.querySelector('aside textarea'));
  });

  it('Leertaste auf einer Option öffnet die Leiste mit dem Cursor im Namen', async () => {
    const { a } = baum();
    zeige();
    taste(weg(a.edgeId), ' ');
    await warte();
    expect(s().selectedEdgeId).toBe(a.edgeId);
    expect(document.activeElement).toBe(host.querySelector('aside input[placeholder="Wie heißt die Option?"]'));
  });

  it('Enter auf „+ Folgefrage“ öffnet die Leiste mit dem Cursor im Feld „Frage“', async () => {
    const { b } = baum();
    zeige();
    taste(knoten(b.nodeId), 'Enter');
    await warte();
    expect(s().selectedNodeId).toBe(b.nodeId);
    expect(document.activeElement).toBe(host.querySelector('aside textarea'));
  });

  it('Enter auf dem Knopf „Option hinzufügen“ in der Karte wählt nichts, der Knopf wirkt selbst', () => {
    const { wurzel } = baum();
    zeige();
    taste(knopf('Option hinzufügen', knoten(wurzel))!, 'Enter');
    expect(s().selectedNodeId).toBeNull();
  });

  it('React Flow löscht nicht selbst: Entf und Rücktaste nehmen nichts weg, wenn nichts gewählt ist (L5)', async () => {
    const { wurzel, a } = baum();
    // React Flow löscht, was in seinem eigenen Zustand „selected“ ist; die App wählt aber nur über den Store
    s().setEdges(s().edges.map((e) => (e.id === a.edgeId ? { ...e, selected: true } : e)));
    s().setNodes(s().nodes.map((n) => (n.id === wurzel ? { ...n, selected: true } : n)));
    zeige();
    await warte();
    const vorher = JSON.stringify([s().nodes.map((n) => n.id), s().edges.map((e) => e.id)]);
    for (const key of ['Backspace', 'Delete']) {
      taste(document.body, key);
      taste(weg(a.edgeId), key);
      taste(knoten(wurzel), key);
    }
    await warte();
    expect(JSON.stringify([s().nodes.map((n) => n.id), s().edges.map((e) => e.id)])).toBe(vorher);
  });

  it('Entf und Rücktaste löschen die gewählte Option auf demselben Weg wie der Knopf (LB-32): mit Meldung und Schritt', async () => {
    const { a } = baum();
    s().leereVerlauf();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    taste(document.body, 'Backspace');
    await warte();
    expect(s().edges.map((e) => e.data!.label)).toEqual(['Netlify']);
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Option „Tailnet“ und 1 Folgefrage gelöscht.');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Option gelöscht']);
    // LB-87: der Fokus liegt auf „Rückgängig“ in der Meldung
    expect(document.activeElement?.textContent).toContain('Rückgängig');
  });

  it('Entf löscht die gewählte Frage; bei der Wurzel und bei „+ Folgefrage“ geschieht nichts (LB-24, LB-32)', async () => {
    const { wurzel, a, b } = baum();
    zeige();
    await warte();
    act(() => s().selectNode(wurzel));
    taste(document.body, 'Delete');
    act(() => s().selectNode(b.nodeId));
    taste(document.body, 'Delete');
    expect(s().nodes).toHaveLength(3);
    act(() => s().selectNode(a.nodeId));
    taste(document.body, 'Delete');
    await warte();
    // die Frage bleibt als Platzhalter, die Option davor bleibt
    expect(s().nodes.find((n) => n.id === a.nodeId)!.data).toEqual({ question: '', remark: '' });
    expect(s().edges).toHaveLength(2);
    expect(host.querySelector('[data-meldung]')!.textContent).toContain('Frage „Welche Adresse?“ gelöscht.');
  });

  it('in einem Textfeld löschen Entf und Rücktaste nichts (LB-32)', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLInputElement>('aside input')!;
    for (const key of ['Backspace', 'Delete']) taste(feld, key);
    await warte();
    expect(s().edges).toHaveLength(2);
    expect(host.querySelector('[data-meldung]')).toBeNull();
  });
});

describe('S2-1: die Taste, die die Leiste öffnet, schreibt nichts ins Feld', () => {
  it('Enter auf einer Frage: Text bleibt unverändert (Feld, Store, Auto-Save), Fokus im Feld „Frage“', async () => {
    const { wurzel } = baum();
    zeige();
    const e = await druecke(knoten(wurzel), 'Enter');
    expect(e.defaultPrevented).toBe(true);
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    expect(document.activeElement).toBe(feld);
    expect(feld.value).toBe('Wo hosten?');
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hosten?');
    await warte();
    expect(autoSave()).toContain('"question":"Wo hosten?"');
    expect(autoSave()).not.toMatch(/"question":"\\n/);
  });

  it('Leertaste auf einer Frage und auf einer Option: Text bleibt unverändert', async () => {
    const { wurzel, a } = baum();
    zeige();
    expect((await druecke(knoten(wurzel), ' ')).defaultPrevented).toBe(true);
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hosten?');
    expect((await druecke(weg(a.edgeId), ' ')).defaultPrevented).toBe(true);
    expect(s().edges.find((x) => x.id === a.edgeId)!.data!.label).toBe('Tailnet');
    expect((await druecke(weg(a.edgeId), 'Enter')).defaultPrevented).toBe(true);
    expect(s().edges.find((x) => x.id === a.edgeId)!.data!.label).toBe('Tailnet');
  });

  it('Enter auf „+ Folgefrage“: der Platzhalter bleibt ein Platzhalter (Text leer, kein Zeilenumbruch)', async () => {
    const { b } = baum();
    zeige();
    await druecke(knoten(b.nodeId), 'Enter');
    expect(document.activeElement).toBe(host.querySelector('aside textarea'));
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('');
    await druecke(knoten(b.nodeId), ' ');
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('');
    await warte();
    expect(autoSave()).not.toContain('\\n');
  });

  it('Platzhalter mit altem Text „Neue Frage“ bleibt unverändert, solange man nichts eingibt (LB-15, LB-92)', async () => {
    const { b } = baum();
    s().updateNode(b.nodeId, { question: 'Neue Frage' });
    zeige();
    await druecke(knoten(b.nodeId), 'Enter');
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('Neue Frage');
  });

  it('Handy: Enter auf „+ Folgefrage“ und auf einer Frage schreibt ebenfalls nichts', async () => {
    matchMediaMit(true);
    const { wurzel, b } = baum();
    zeige();
    const e1 = await druecke(knoten(b.nodeId), 'Enter');
    expect(e1.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(host.querySelector('section textarea[placeholder="Wie lautet die Frage?"]'));
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('');
    s().clearSelection();
    await warte();
    await druecke(knoten(wurzel), 'Enter');
    // LB-57a (R10-K3): am Handy bleibt der Fokus draußen, kein Feld bekommt ihn
    expect(document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement).toBe(false);
    expect(s().selectedNodeId).toBe(wurzel);
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hosten?');
    expect(s().nodes.find((n) => n.id === b.nodeId)!.data.question).toBe('');
  });

  it('eine andere Taste oder ein Enter im Feld selbst bleibt unberührt (Zeilenumbruch im Feld „Frage“ ist erlaubt)', async () => {
    const { wurzel } = baum();
    zeige();
    await druecke(knoten(wurzel), 'Enter');
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    const e = await druecke(feld, 'Enter');
    expect(e.defaultPrevented).toBe(false);
    expect(s().nodes.find((n) => n.id === wurzel)!.data.question).toBe('Wo hosten?\n');
  });
});

describe('R10-S1: die Markierung im Baum folgt der Auswahl', () => {
  const markiertK = () => [...host.querySelectorAll('.react-flow__node.selected')].map((el) => el.getAttribute('data-id'));
  const markiertE = () => [...host.querySelectorAll('.react-flow__edge.selected')].map((el) => el.getAttribute('data-id'));

  it('nach „+ Option hinzufügen“ ist die neue Option markiert, keine Frage', async () => {
    const { wurzel } = baum();
    zeige();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    messe();
    const neu = s().edges[2].id;
    expect(markiertE()).toEqual([neu]);
    expect(markiertK()).toEqual([]);
    expect(weg(neu).querySelector('[data-optionlabel]')!.className).toContain('bg-neutral-400/30');
    expect(knoten(wurzel).firstElementChild!.className).not.toContain('ring-2');
  });

  it('Enter auf „Option hinzufügen“ per Tastatur: die Option trägt die Markierung, nicht die Frage; nach Esc keine', async () => {
    const { wurzel } = baum();
    zeige();
    const k = knopf('Option hinzufügen', knoten(wurzel))!;
    // React Flow bekommt die Taste vom Knopf aus (Blasen) und wählt von sich aus die Frage: das darf nichts ändern
    act(() => void k.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    klick(k);
    await warte();
    messe();
    const neu = s().edges[2].id;
    expect(markiertE()).toEqual([neu]);
    expect(markiertK()).toEqual([]);
    taste(document.activeElement!, 'Escape');
    await warte();
    expect(s().selectedEdgeId).toBeNull();
    expect(markiertE()).toEqual([]);
    expect(markiertK()).toEqual([]);
    expect(host.querySelector('[class*="ring-2"]')).toBeNull();
  });

  it('Enter auf einer Frage markiert diese Frage; Esc nimmt die Markierung weg', async () => {
    const { wurzel } = baum();
    zeige();
    await druecke(knoten(wurzel), 'Enter');
    expect(markiertK()).toEqual([wurzel]);
    expect(knoten(wurzel).firstElementChild!.className).toContain('ring-2');
    taste(document.activeElement!, 'Escape');
    await warte();
    expect(markiertK()).toEqual([]);
  });

  it('Auswahl über React Flow allein (select-Änderung) verändert den Store nicht', async () => {
    const { wurzel, a } = baum();
    zeige();
    await warte();
    // Enter auf dem Knopf in der Karte läuft nach oben zur Karte; React Flow liest das als „Frage wählen“ (@xyflow/react index.mjs:2169–2172)
    taste(knopf('Option hinzufügen', knoten(wurzel))!, 'Enter');
    await warte();
    expect(s().selectedNodeId).toBeNull();
    expect(s().nodes.some((n) => n.selected)).toBe(false);
    expect(s().edges.some((e) => e.selected)).toBe(false);
    expect(markiertK()).toEqual([]);
    klick(weg(a.edgeId));
    await warte();
    expect(markiertE()).toEqual([a.edgeId]);
    expect(s().edges.some((e) => e.selected)).toBe(false);
  });
});

describe('R10-S2 (LB-89): Tastatur-Fokus im Baum hat einen Ring', () => {
  const css = readFileSync('src/index.css', 'utf8');
  it('index.css legt den Ring auf den Inhalt von Frage, „+ Folgefrage“ und Option (React Flow nimmt den Ring am Knoten weg)', () => {
    const regel = (wahl: string) => {
      const treffer = css.match(new RegExp(`${wahl.replace(/[.*+?^$()[\]]/g, '\\$&')}[^{]*\\{([^}]*)\\}`));
      return treffer?.[1] ?? '';
    };
    expect(css).toContain('.react-flow__node:focus-visible > div');
    expect(css).toContain('.react-flow__edge:focus-visible [data-optionlabel]');
    const r = regel('.react-flow__edge:focus-visible [data-optionlabel]');
    expect(r).toMatch(/outline:\s*2px solid #f5f5f5/);
    expect(r).toMatch(/outline-offset:\s*2px/);
  });

  it('der Inhalt, auf dem der Ring liegt, ist das erste Kind des Knotens bzw. trägt data-optionlabel', () => {
    const { wurzel, a, b } = baum();
    zeige();
    for (const id of [wurzel, a.nodeId, b.nodeId]) expect(knoten(id).firstElementChild!.tagName).toBe('DIV');
    expect(knoten(b.nodeId).firstElementChild!.hasAttribute('data-platzhalter')).toBe(true);
    expect(weg(a.edgeId).querySelector('[data-optionlabel]')).not.toBeNull();
  });
});

describe('Zoom und Tippen (LB-55a)', () => {
  it('die Fläche meldet ihren Zoom, der Knopf trägt die Klasse, auf die die Regel für Touch zielt (CSS: Browser-Beleg)', () => {
    baum();
    zeige();
    expect(['true', 'false']).toContain(host.querySelector('[data-zoom-klein]')!.getAttribute('data-zoom-klein'));
    expect(host.querySelector('.lb-optionknopf')).not.toBeNull();
  });
});

describe('Hinweise per Tippen (LB-60)', () => {
  it('„Begründung anzeigen“ an der Option: Tippen zeigt, erneutes Tippen und Esc schließen; aria-expanded', async () => {
    const { a } = baum();
    s().updateEdge(a.edgeId, { reasoning: 'Läuft schon im Heimnetz' });
    zeige();
    const hinweis = weg(a.edgeId).querySelector<HTMLButtonElement>('button[aria-label="Begründung anzeigen"]')!;
    expect(hinweis.getAttribute('aria-expanded')).toBe('false');
    klick(hinweis);
    expect(hinweis.getAttribute('aria-expanded')).toBe('true');
    const blase = document.body.querySelector('[role="tooltip"]')!;
    expect(blase.textContent).toBe('Läuft schon im Heimnetz');
    expect(hinweis.getAttribute('aria-describedby')).toBe(blase.id);
    klick(hinweis);
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    klick(hinweis);
    taste(document, 'Escape');
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
    expect(hinweis.getAttribute('aria-expanded')).toBe('false');
    // Tippen auf die Option selbst wurde durch den Knopf nicht ausgelöst
    expect(s().selectedEdgeId).toBeNull();
  });

  it('Tippen daneben schließt die Blase', () => {
    const { a } = baum();
    s().updateEdge(a.edgeId, { reasoning: 'Grund' });
    zeige();
    klick(weg(a.edgeId).querySelector('button[aria-label="Begründung anzeigen"]')!);
    expect(document.body.querySelector('[role="tooltip"]')).not.toBeNull();
    act(() => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    expect(document.body.querySelector('[role="tooltip"]')).toBeNull();
  });

  it('ohne Begründung kein „?“; „Bemerkung anzeigen“ nur in „Kurz“, sonst steht die Bemerkung in der Karte', () => {
    const { wurzel, a } = baum();
    s().updateNode(wurzel, { remark: 'Gilt für alle Dienste' });
    zeige();
    expect(weg(a.edgeId).querySelector('button[aria-label="Begründung anzeigen"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Bemerkung anzeigen"]')).toBeNull();
    expect(knoten(wurzel).textContent).toContain('Gilt für alle Dienste');
    act(() => s().setViewMode('simple'));
    const hinweis = knoten(wurzel).querySelector<HTMLButtonElement>('button[aria-label="Bemerkung anzeigen"]')!;
    klick(hinweis);
    expect(document.body.querySelector('[role="tooltip"]')!.textContent).toBe('Gilt für alle Dienste');
  });
});

describe('Erster Start (LB-62 bis LB-66)', () => {
  it('zeigt „Worum geht es?“ statt des Baums, ohne Zoom-Knöpfe und Übersichtskarte', () => {
    zeige();
    expect(host.textContent).toContain('Worum geht es?');
    expect(host.textContent).toContain(
      'Schreib die Frage auf, die du entscheiden willst. Optionen und Argumente kommen danach.',
    );
    const feld = host.querySelector<HTMLInputElement>('input[placeholder="Zum Beispiel: Welches Auto kaufe ich?"]')!;
    expect(feld.labels![0].textContent).toBe('Worum geht es?');
    expect(document.activeElement).toBe(feld);
    expect(host.querySelector('.react-flow')).toBeNull();
    expect(host.querySelector('.react-flow__controls')).toBeNull();
    expect(host.querySelector('.react-flow__minimap')).toBeNull();
    expect(knopf('Frage anlegen')).toBeDefined();
    expect(knopf('Gespeicherte Entscheidung laden')).toBeDefined();
    // die Kopfleiste ist vollständig da
    for (const t of ['Neu', 'Laden', 'Speichern']) {
      expect(host.querySelector(`header button[aria-label="${t}"]`)).not.toBeNull();
    }
  });

  it('leeres Feld: nichts geschieht, darunter steht „Schreib zuerst eine Frage.“ (mit aria-describedby)', () => {
    zeige();
    klick(knopf('Frage anlegen')!);
    expect(host.textContent).toContain('Schreib zuerst eine Frage.');
    const feld = host.querySelector<HTMLInputElement>('#' + CSS.escape(host.querySelector('label')!.htmlFor))!;
    const meldung = [...host.querySelectorAll('p')].find((p) => p.textContent === 'Schreib zuerst eine Frage.')!;
    expect(feld.getAttribute('aria-describedby')).toBe(meldung.id);
    expect(s().nodes[0].data.question).toBe('');
    expect(host.querySelector('.react-flow')).toBeNull();
    // beim Weitertippen verschwindet der Satz
    tippe(feld, 'A');
    expect(host.textContent).not.toContain('Schreib zuerst eine Frage.');
  });

  it('Enter im Feld wirkt wie „Frage anlegen“: Baum erscheint, Titel wird ersetzt, Fokus auf „Option hinzufügen“ der Wurzel', async () => {
    zeige();
    const feld = host.querySelector<HTMLInputElement>('input[placeholder^="Zum Beispiel"]')!;
    tippe(feld, 'Welches Auto kaufe ich?');
    act(() => {
      feld.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await warte(100);
    expect(host.querySelector('.react-flow')).not.toBeNull();
    expect(s().nodes[0].data.question).toBe('Welches Auto kaufe ich?');
    expect(s().title).toBe('Welches Auto kaufe ich?');
    expect(host.querySelector<HTMLInputElement>('header input')!.value).toBe('Welches Auto kaufe ich?');
    const wurzel = knoten(s().nodes[0].id);
    expect(document.activeElement).toBe(knopf('Option hinzufügen', wurzel));
    // jetzt gilt die Wurzel im Baum, kein Erststart mehr
    expect(host.textContent).not.toContain('Worum geht es?');
  });

  it('kein Erststart bei einer Frage mit Text, bei „Neu“ wieder', () => {
    s().updateNode(s().nodes[0].id, { question: 'Auto?' });
    zeige();
    expect(host.textContent).not.toContain('Worum geht es?');
    act(() => s().newTree());
    expect(host.textContent).toContain('Worum geht es?');
  });

  it('alte Sicherung mit dem Standardtext der Wurzel zeigt den Erststart', () => {
    s().updateNode(s().nodes[0].id, { question: 'Was ist die grundlegende Frage?' });
    zeige();
    expect(host.textContent).toContain('Worum geht es?');
  });

  it('ist die einzige Frage gewählt, bleibt der Baum (der Text lässt sich in der Leiste leeren)', () => {
    s().updateNode(s().nodes[0].id, { question: 'Auto?' });
    s().selectNode(s().nodes[0].id);
    zeige();
    act(() => s().updateNode(s().nodes[0].id, { question: '' }));
    expect(host.textContent).not.toContain('Worum geht es?');
    expect(host.querySelector('.react-flow')).not.toBeNull();
  });
});

describe('Handy: Blatt statt Leiste (LB-54 bis LB-57, LB-56)', () => {
  beforeEach(() => matchMediaMit(true));

  it('Tippen auf eine Frage öffnet das Blatt (section, nicht aside), ohne Fokus in einem Feld (LB-57a)', async () => {
    const { wurzel } = baum();
    zeige();
    expect(host.querySelector('aside')).toBeNull();
    const blatt = host.querySelector('section[data-blatt]')!;
    expect(blatt.hasAttribute('inert')).toBe(true);
    klick(knoten(wurzel));
    await warte();
    expect(blatt.hasAttribute('inert')).toBe(false);
    expect(blatt.getAttribute('aria-labelledby')).toBe(blatt.querySelector('h2')!.id);
    expect(blatt.getAttribute('aria-modal')).toBeNull();
    expect(blatt.querySelector('h2')!.textContent).toBe('Frage');
    expect(knopf('Fertig', blatt)).toBeDefined();
    expect(host.querySelector('[aria-label="Schließen"]')).toBeNull();
    expect(blatt.contains(document.activeElement)).toBe(false);
  });

  it('nach „Option hinzufügen“ steht der Cursor sofort im Namen (LB-4), nach „+ Folgefrage“ im Feld „Frage“ (LB-13)', async () => {
    const { wurzel, b } = baum();
    zeige();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    expect(document.activeElement).toBe(host.querySelector('section input[placeholder="Wie heißt die Option?"]'));
    klick(knoten(b.nodeId).querySelector('[data-platzhalter]')!);
    await warte();
    expect(document.activeElement).toBe(host.querySelector('section textarea[placeholder="Wie lautet die Frage?"]'));
  });

  it('„Fertig“ und Tippen auf leere Fläche schließen das Blatt; ein anderes Element zeigt seinen Inhalt (LB-59)', async () => {
    const { wurzel, a } = baum();
    zeige();
    klick(knoten(wurzel));
    expect(s().selectedNodeId).toBe(wurzel);
    klick(weg(a.edgeId));
    act(() => s().selectEdge(a.edgeId));
    expect(host.querySelector('section h2')!.textContent).toBe('Option');
    klick(knopf('Fertig', host.querySelector('section')!)!);
    expect(s().selectedEdgeId).toBeNull();
    expect(host.querySelector('section')!.hasAttribute('inert')).toBe(true);
  });

  it('keine Übersichtskarte am Handy, Zoom-Knöpfe bleiben (LB-56)', () => {
    baum();
    zeige();
    expect(host.querySelector('.react-flow__minimap')).toBeNull();
    expect(host.querySelector('.react-flow__controls')).not.toBeNull();
  });

  it('Kopfleiste in zwei Zeilen: Titel oben; Darstellung, Neu, Laden, Speichern unten, ohne Auswertungsknopf (LB-54)', () => {
    baum();
    zeige();
    const zeilen = host.querySelectorAll('header > div');
    expect(zeilen).toHaveLength(2);
    expect(zeilen[0].querySelector('input[aria-label="Titel der Entscheidung"]')).not.toBeNull();
    expect(zeilen[1].querySelector('[role="group"][aria-label="Darstellung"]')).not.toBeNull();
    for (const t of ['Neu', 'Laden', 'Speichern']) {
      expect(zeilen[1].querySelector(`button[aria-label="${t}"]`)).not.toBeNull();
    }
  });

  it('Reiter „Auswertung“ schließt das Blatt (LB-78)', async () => {
    const { wurzel } = baum();
    zeige();
    klick(knoten(wurzel));
    expect(s().selectedNodeId).toBe(wurzel);
    klick(host.querySelector('#reiter-auswertung')!);
    expect(s().selectedNodeId).toBeNull();
    expect(s().reiter).toBe('auswertung');
    expect(host.querySelector('section')!.hasAttribute('inert')).toBe(true);
  });
});
