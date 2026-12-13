import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act, useMemo } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import { verschiebung, zentrierung } from '@/utils/ansicht';
import { istPlatzhalter } from '@/utils/baum';
import { PLATZHALTER_MASSE } from '@/utils/layout';
import App from '@/App';
import { merkeIntroGesehen } from '@/intro/merker';

/**
 * Ansichtsführung der Canvas (L4, LB-8, LB-58): Ob die Canvas `fitView` bzw. `setViewport` aufruft und womit,
 * hängt an Maßen, die jsdom nicht liefert. Darum: `useReactFlow` bekommt Zähler statt Bewegung, ein fester
 * Ausschnitt (`vp`), und die Leiste (320 px) bzw. das Blatt (300 px) haben feste Höhe/Breite.
 * Die Rechenfunktionen selbst prüft `ansicht.test.ts`; hier geht es darum, dass sie mit den richtigen Zahlen aufgerufen werden.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FLAECHE = { w: 1000, h: 800 };
const LEISTE_BREITE = 320;
const BLATT_HOEHE = 300;

const rf = vi.hoisted(() => ({
  fit: vi.fn(() => Promise.resolve(true)),
  set: vi.fn(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    (_ansicht: unknown, _optionen?: unknown) => Promise.resolve(true),
  ),
  vp: { x: 0, y: 0, zoom: 1 } as { x: number; y: number; zoom: number },
  /** Wird vor jedem Aufruf von `getViewport` befragt: erlaubt, den Ausschnitt aus dem aktuellen Baum zu rechnen */
  vorher: null as null | (() => void),
}));

vi.mock('@xyflow/react', async (original) => {
  const echt = await original<typeof import('@xyflow/react')>();
  return {
    ...echt,
    useReactFlow: () => {
      const api = echt.useReactFlow();
      // stabil wie das Original, sonst liefe jeder Effekt der Canvas bei jedem Zeichnen neu
      return useMemo(
        () => ({
          ...api,
          fitView: rf.fit,
          setViewport: rf.set,
          getViewport: () => {
            rf.vorher?.();
            return { ...rf.vp };
          },
        }),
        [api],
      );
    },
  };
});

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
  HTMLElement.prototype.getBoundingClientRect = function () {
    return { x: 0, y: 0, left: 0, top: 0, right: FLAECHE.w, bottom: FLAECHE.h, width: FLAECHE.w, height: FLAECHE.h, toJSON() {} };
  };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-leiste') ? LEISTE_BREITE : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-blatt') ? BLATT_HOEHE : 0;
    },
  });
});

beforeEach(() => {
  localStorage.clear();
  merkeIntroGesehen(); // sonst startet der Erstlauf mit Beispielbaum (Intro IN-1)
  matchMediaMit(false);
  rf.vorher = null;
  rf.vp = { x: 0, y: 0, zoom: 1 };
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
  vi.clearAllMocks();
});

const zeige = () => act(() => root.render(<App />));
const warte = (ms = 80) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const knopf = (text: string, wurzel: ParentNode = host) =>
  [...wurzel.querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
const knoten = (id: string) => host.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`)!;

/** Wurzel „Wo hosten?“ mit einer Option „Tailnet“ (Platzhalter dahinter) */
function baum() {
  s().newTree();
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: 'Wo hosten?' });
  const a = s().addOption(wurzel);
  s().updateEdge(a.edgeId, { label: 'Tailnet' });
  s().clearSelection();
  s().fokusErledigt();
  s().sichtErledigt();
  return { wurzel, a };
}

/** Maße wie in `Canvas.knotenRechteck`: jsdom misst nichts, also gelten die Ersatzmaße der Canvas */
function weltRechteck(id: string) {
  const st = s();
  const n = st.nodes.find((x) => x.id === id)!;
  const platz = istPlatzhalter(n, st.nodes, st.edges) && st.selectedNodeId !== id;
  return {
    x: n.position.x,
    y: n.position.y,
    w: platz ? PLATZHALTER_MASSE.width : 260,
    h: platz ? PLATZHALTER_MASSE.height : 72,
  };
}
function optionWelt(edgeId: string) {
  const e = s().edges.find((x) => x.id === edgeId)!;
  const q = weltRechteck(e.source);
  const z = weltRechteck(e.target);
  const mx = (q.x + q.w + z.x) / 2;
  const my = (q.y + q.h / 2 + z.y + z.h / 2) / 2;
  return { x: mx - 70, y: my - 16, w: 140, h: 32 };
}
const vereint = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
};

describe('Ansicht: ganz zeigen nur beim Start, Laden, „Neu“ (L4)', () => {
  it('beim ersten Zeichnen wird der Baum einmal eingepasst', async () => {
    baum();
    zeige();
    await warte();
    expect(rf.fit).toHaveBeenCalledTimes(1);
  });

  it('„+ Option hinzufügen“ passt nicht neu ein (Zoom bleibt) und legt die Fläche nicht um', async () => {
    const { wurzel } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    rf.set.mockClear();
    klick(knopf('Option hinzufügen', knoten(wurzel))!);
    await warte();
    expect(s().edges).toHaveLength(2);
    expect(rf.fit).not.toHaveBeenCalled();
    for (const [ansicht] of rf.set.mock.calls) expect((ansicht as { zoom: number }).zoom).toBe(1);
  });

  it('jede Änderung der Gestalt (neue Frage, Text in „+ Folgefrage“) passt nicht neu ein', async () => {
    const { a } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    act(() => s().updateNode(a.nodeId, { question: 'Welche Adresse?' }));
    await warte();
    act(() => void s().addOption(a.nodeId));
    await warte();
    expect(s().nodes.length).toBeGreaterThan(2);
    expect(rf.fit).not.toHaveBeenCalled();
  });

  it('Laden einer Datei und „Frage anlegen“ im Erststart (Zähler `einpassen`) passen ein', async () => {
    baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    act(() => s().loadTree({ version: 1, title: 'Geladen', nodes: s().nodes, edges: s().edges } as never));
    await warte();
    expect(rf.fit).toHaveBeenCalledTimes(1);
    act(() => void s().legeFrageAn('Neue Wurzel?'));
    await warte();
    expect(rf.fit).toHaveBeenCalledTimes(2);
  });
});

describe('Ansicht am Rechner: nach „+ Option hinzufügen“ nur verschieben, wenn sie verdeckt wäre (LB-8)', () => {
  /** Ausschnitt so legen, dass der rechte Rand von Option und Folgefrage der zuletzt angelegten Option bei `rechts` Pixeln liegt, mittig in der Höhe */
  function legeRechtsRand(rechts: number) {
    rf.vorher = () => {
      const e = s().edges[s().edges.length - 1];
      const welt = vereint(optionWelt(e.id), weltRechteck(e.target));
      rf.vp = { x: rechts - (welt.x + welt.w) * 0.8, y: FLAECHE.h / 2 - (welt.y + welt.h / 2) * 0.8, zoom: 0.8 };
    };
  }

  it('liegt die neue Option unter der Leiste, rückt die Ansicht genau so weit nach links, dass sie daneben steht; Zoom bleibt', async () => {
    const { wurzel } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    rf.set.mockClear();
    // sichtbar sind 1000 − 320 = 680 px, minus 16 px Rand → der sichtbare Teil endet rechts bei 664
    legeRechtsRand(800);
    act(() => void s().addOption(wurzel));
    await warte();
    expect(rf.fit).not.toHaveBeenCalled();
    expect(rf.set).toHaveBeenCalledTimes(1);
    const [ansicht] = rf.set.mock.calls[0] as [{ x: number; y: number; zoom: number }];
    const e = s().edges[s().edges.length - 1];
    const welt = vereint(optionWelt(e.id), weltRechteck(e.target));
    // rechter Rand 800 → 664: 136 px nach links, nicht weiter, nicht nach oben oder unten
    expect(ansicht.x).toBeCloseTo(800 - (welt.x + welt.w) * 0.8 - 136, 5);
    expect(ansicht.y).toBeCloseTo(FLAECHE.h / 2 - (welt.y + welt.h / 2) * 0.8, 5);
    expect(ansicht.zoom).toBe(0.8);
  });

  it('liegt sie schon im sichtbaren Teil, bleibt die Ansicht stehen', async () => {
    const { wurzel } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    rf.set.mockClear();
    legeRechtsRand(600);
    act(() => void s().addOption(wurzel));
    await warte();
    expect(rf.fit).not.toHaveBeenCalled();
    expect(rf.set).not.toHaveBeenCalled();
    expect(s().zeigeOption).toBeNull();
  });

  it('rechnet mit denselben Funktionen wie `ansicht.ts` (gleiche Zahlen)', () => {
    const rect = { x: 800 - 100, y: 100, w: 100, h: 32 };
    expect(verschiebung(rect, { x: 0, y: 0, w: 680, h: 800 }).dx).toBe(-136);
  });
});

describe('Ansicht am Handy: Blatt öffnet, Element steht mittig über dem Blatt, Zoom bleibt (LB-58)', () => {
  beforeEach(() => matchMediaMit(true));

  it('Tippen auf eine Frage: mittig im Teil über dem Blatt (800 − 300 = 500 px hoch), Zoom unverändert', async () => {
    const { wurzel } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    rf.set.mockClear();
    rf.vp = { x: 40, y: 30, zoom: 0.6 };
    klick(knoten(wurzel));
    await warte();
    expect(rf.fit).not.toHaveBeenCalled();
    expect(rf.set).toHaveBeenCalledTimes(1);
    const [ansicht] = rf.set.mock.calls[0] as [{ x: number; y: number; zoom: number }];
    const w = weltRechteck(wurzel);
    const schirm = { x: w.x * 0.6 + 40, y: w.y * 0.6 + 30, w: w.w * 0.6, h: w.h * 0.6 };
    const d = zentrierung(schirm, { x: 0, y: 0, w: FLAECHE.w, h: FLAECHE.h - BLATT_HOEHE });
    expect(ansicht.zoom).toBe(0.6);
    expect(ansicht.x).toBeCloseTo(40 + d.dx, 5);
    expect(ansicht.y).toBeCloseTo(30 + d.dy, 5);
    // ausgeschrieben: Mitte der Frage landet bei (500, 250)
    expect(schirm.x + schirm.w / 2 + d.dx).toBeCloseTo(500, 5);
    expect(schirm.y + schirm.h / 2 + d.dy).toBeCloseTo(250, 5);
  });

  it('Tippen auf eine Option am Handy: die Beschriftung der Option steht mittig über dem Blatt', async () => {
    const { a } = baum();
    zeige();
    await warte();
    rf.fit.mockClear();
    rf.set.mockClear();
    act(() => s().selectEdge(a.edgeId));
    await warte();
    expect(rf.fit).not.toHaveBeenCalled();
    expect(rf.set).toHaveBeenCalledTimes(1);
    const [ansicht] = rf.set.mock.calls[0] as [{ x: number; y: number; zoom: number }];
    const o = optionWelt(a.edgeId);
    expect(ansicht.x + o.x + o.w / 2).toBeCloseTo(500, 5);
    expect(ansicht.y + o.y + o.h / 2).toBeCloseTo(250, 5);
  });
});
