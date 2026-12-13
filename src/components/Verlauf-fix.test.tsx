import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useDecisionStore } from '@/store/useDecisionStore';
import { tr } from '@/i18n';
import App from '@/App';
import { merkeIntroGesehen } from '@/intro/merker';
import { MELDUNG_MS } from '@/components/Meldung';
import { tasteVon } from '@/utils/tasten';

// Reicht React Flow durch und merkt sich die Eigenschaften, damit der Test das Ziehen auslösen kann (jsdom kann nicht ziehen)
const flow = vi.hoisted(() => ({ props: null as null | import('@xyflow/react').ReactFlowProps }));
vi.mock('@xyflow/react', async (original) => {
  const echt = await original<typeof import('@xyflow/react')>();
  return {
    ...echt,
    ReactFlow: (props: import('@xyflow/react').ReactFlowProps) => {
      flow.props = props;
      return <echt.ReactFlow {...props} />;
    },
  };
});

/**
 * Fix-Runde nach Review 15 in der Oberfläche (jsdom): Ziehen sperrt Rückgängig (R15-M1), Ziehen und Beschriftung
 * ziehen über die Oberfläche (C2, E1), Neu-Anordnen (C1), Eingabehilfe (R15-K2), Fokus (R15-K6), Texte (R15-K4),
 * „Neu“ doppelt (S3-1), Feld-Schritte mit Fokusverlust (EE1, TB1).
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

describe('R15-M1 in der Oberfläche: während eines Ziehens sind Rückgängig und Wiederholen gesperrt', () => {
  it('die Knöpfe sind während des Ziehens disabled, danach wieder aktiv', async () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    zeige();
    await warte();
    expect(kopf('Rückgängig').disabled).toBe(false);
    act(() => s().beginneZiehen());
    expect(kopf('Rückgängig').disabled).toBe(true);
    expect(kopf('Wiederholen').disabled).toBe(true);
    // gesperrt heißt: auch der Name nennt keinen Schritt
    expect(kopf('Rückgängig').getAttribute('aria-label')).toBe('Rückgängig');
    act(() => s().beendeZiehen());
    expect(kopf('Rückgängig').disabled).toBe(false);
    expect(kopf('Rückgängig').getAttribute('aria-label')).toBe('Rückgängig: Option gelöscht');
  });

  it('Strg+Z, Strg+Umschalt+Z und Strg+Y tun während des Ziehens nichts, die Taste bleibt trotzdem bei der App', async () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    s().rueckgaengig();
    s().wiederholen();
    s().rueckgaengig();
    zeige();
    await warte();
    const stand = JSON.stringify([s().nodes.length, s().edges.length]);
    const namen = s().verlauf.zurueck.length;
    act(() => s().beginneZiehen());
    for (const e of [strgZ(document), strgZ(document, { shiftKey: true }), taste(document, 'y', { ctrlKey: true })]) {
      expect(e.defaultPrevented).toBe(true);
    }
    expect(JSON.stringify([s().nodes.length, s().edges.length])).toBe(stand);
    expect(s().verlauf.zurueck.length).toBe(namen);
    expect(s().verlauf.vor).toHaveLength(1);
    act(() => s().beendeZiehen());
    strgZ(document, { shiftKey: true });
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false);
  });

  it('Entf löscht während des Ziehens nichts', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    act(() => s().beginneZiehen());
    taste(document.body, 'Delete');
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(true);
    expect(s().meldung).toBeNull();
    act(() => s().beendeZiehen());
    taste(document.body, 'Delete');
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false);
  });

  it('Sicherung: Endet ein Ziehen ohne Meldung des Baums (Maus losgelassen), ist Rückgängig bald wieder frei', async () => {
    const { a } = baum();
    s().deleteOption(a.edgeId);
    zeige();
    await warte();
    act(() => s().beginneZiehen());
    expect(s().zieht).toBe(true);
    act(() => void window.dispatchEvent(new MouseEvent('mouseup')));
    await warte(120);
    expect(s().zieht).toBe(false);
    expect(kopf('Rückgängig').disabled).toBe(false);
  });

  it('Sicherung: Fensterwechsel (blur) beendet ein hängengebliebenes Ziehen', async () => {
    baum();
    zeige();
    await warte();
    act(() => s().beginneZiehen());
    act(() => void window.dispatchEvent(new Event('blur')));
    await warte(120);
    expect(s().zieht).toBe(false);
  });

  it('Frage ziehen in der Oberfläche (C2): Beginn und Ende des Ziehens von React Flow sind angeschlossen', async () => {
    const { wurzel } = baum();
    zeige();
    await warte(200);
    expect(flow.props).not.toBeNull();
    const davor = JSON.stringify(s().nodes.find((n) => n.id === wurzel)!.position);
    act(() => flow.props!.onNodeDragStart?.({} as never, {} as never, [] as never));
    expect(s().zieht).toBe(true);
    expect(kopf('Rückgängig').disabled).toBe(true);
    act(() => s().setNodes(s().nodes.map((n) => (n.id === wurzel ? { ...n, position: { x: 321, y: 123 }, dragging: true } : n))));
    act(() => flow.props!.onNodeDragStop?.({} as never, {} as never, [] as never));
    expect(s().zieht).toBe(false);
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Verschoben']);
    klick(kopf('Rückgängig'));
    expect(JSON.stringify(s().nodes.find((n) => n.id === wurzel)!.position)).toBe(davor);
  });

  it('Beschriftung ziehen in der Oberfläche (E1): ein Schritt „Verschoben“; ein Klick ohne Bewegung ist keiner', async () => {
    const { a } = baum();
    zeige();
    await warte(200);
    const beschriftung = [...host.querySelectorAll<HTMLElement>('[data-optionlabel]')].find((x) => x.textContent?.includes('Tailnet'))!;
    expect(beschriftung).toBeTruthy();
    const maus = (ziel: EventTarget, type: string, x: number, y: number) =>
      act(() => void ziel.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })));
    // Klick ohne Bewegung
    maus(beschriftung, 'mousedown', 50, 50);
    maus(document, 'mouseup', 50, 50);
    expect(s().verlauf.zurueck).toHaveLength(0);
    // Ziehen
    maus(beschriftung, 'mousedown', 50, 50);
    maus(document, 'mousemove', 70, 60);
    expect(s().zieht).toBe(true);
    maus(document, 'mousemove', 90, 80);
    maus(document, 'mouseup', 90, 80);
    expect(s().zieht).toBe(false);
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Verschoben']);
    expect(s().edges.find((e) => e.id === a.edgeId)!.data).toHaveProperty('labelOffsetX');
    klick(kopf('Rückgängig'));
    expect(s().edges.find((e) => e.id === a.edgeId)!.data).not.toHaveProperty('labelOffsetX');
  });
});

/** jsdom misst nichts: neue Fragen bekommen feste Maße, sonst kann der Baum nicht angeordnet werden */
const messe = () =>
  act(() =>
    s().setNodes(
      s().nodes.map((n) => (n.measured ? n : ({ ...n, width: 200, height: 60, measured: { width: 200, height: 60 } } as never))),
    ),
  );

describe('C1: nach Rückgängig aus einer anderen Darstellung wird der Baum neu angeordnet', () => {
  it('der Canvas ordnet bei steigendem Zähler neu an', async () => {
    const { wurzel } = baum();
    zeige();
    await warte(200);
    act(() => s().setViewMode('simple'));
    await warte(200);
    // ein Schritt, der die Gestalt des Baums nicht ändert: nur der Zähler löst das Neu-Anordnen aus
    act(() => s().faerbe(wurzel, 1));
    messe();
    await warte(200);
    act(() => s().setViewMode('normal'));
    await warte(200);
    const ziel = s().verlauf.zurueck[s().verlauf.zurueck.length - 1];
    klick(kopf('Rückgängig'));
    messe();
    await warte(200);
    const vorher = s().neuAnordnen;
    expect(vorher).toBeGreaterThan(0);
    // Der Schnappschuss kennt nur die Anordnung der „kurzen“ Darstellung; angezeigt wird die der normalen
    const gezeigt = s().nodes.map((n) => `${n.id}:${n.position.x},${n.position.y}`).join('|');
    const imSchritt = ziel.davor.nodes.map((n) => `${n.id}:${n.position.x},${n.position.y}`).join('|');
    expect(gezeigt).not.toBe(imSchritt);
  });
});

describe('R15-K2: Eingabehilfe kann nicht hängen bleiben', () => {
  it('compositionstart ohne compositionend (abgebrochen): danach wirkt Strg+Z wieder', async () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLTextAreaElement>('aside textarea')!;
    act(() => feld.focus());
    tippe(feld, 'Wo hosten? ä');
    act(() => void feld.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    // Das Ereignis selbst sagt, ob die Eingabehilfe läuft
    expect(strgZ(feld, { isComposing: true }).defaultPrevented).toBe(false);
    // Abbruch ohne compositionend, danach ein normaler Tastendruck
    const e = strgZ(feld);
    expect(e.defaultPrevented).toBe(true);
    expect(feld.value).toBe('Wo hosten?');
  });

  it('nach dem Fokuswechsel auf body wirkt Strg+Z und Entf ebenfalls', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    const feld = host.querySelector<HTMLInputElement>('aside input')!;
    act(() => feld.focus());
    act(() => void feld.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    act(() => feld.blur());
    taste(document.body, 'Delete');
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(false);
    expect(strgZ(document.body).defaultPrevented).toBe(true);
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(true);
  });
});

describe('R15-K6: der Fokus fällt nicht auf body', () => {
  it('Rückgängig mit dem Fokus auf dem Knopf, bis der Verlauf leer ist: der Fokus geht auf Wiederholen', async () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().clearSelection();
    zeige();
    await warte();
    const rueck = kopf('Rückgängig');
    act(() => rueck.focus());
    expect(document.activeElement).toBe(rueck);
    klick(rueck);
    await warte(120);
    expect(rueck.disabled).toBe(true);
    expect(document.activeElement).toBe(kopf('Wiederholen'));
  });

  it('Wiederholen mit dem Fokus auf dem Knopf, bis nichts mehr zu wiederholen ist: der Fokus geht auf Rückgängig', async () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().clearSelection();
    s().rueckgaengig();
    zeige();
    await warte();
    const wieder = kopf('Wiederholen');
    act(() => wieder.focus());
    klick(wieder);
    await warte(120);
    expect(wieder.disabled).toBe(true);
    expect(document.activeElement).toBe(kopf('Rückgängig'));
  });

  it('der Fokus auf einem anderen Element bleibt, wenn „Rückgängig“ gesperrt wird', async () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().clearSelection();
    zeige();
    await warte();
    const titel = host.querySelector<HTMLInputElement>('header input')!;
    act(() => titel.focus());
    strgZ(document);
    await warte(120);
    expect(document.activeElement).toBe(titel);
  });
});

describe('R15-K4: Meldung und Ansage', () => {
  it('LB-29: die Meldung steht genau 8 Sekunden (nicht länger)', async () => {
    expect(MELDUNG_MS).toBe(8000);
    vi.useFakeTimers();
    const { a } = baum();
    zeige();
    act(() => s().deleteOption(a.edgeId));
    // Fokus liegt auf „Rückgängig“ (LB-87): die Zeit steht; erst ohne Fokus läuft sie
    act(() => void (document.activeElement as HTMLElement | null)?.blur());
    act(() => void vi.advanceTimersByTime(7999));
    expect(s().meldung).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(s().meldung).toBeNull();
  });

  it('gleiche Ansagen hintereinander werden neu gelesen: der Text unterscheidet sich (NBSP)', async () => {
    const { wurzel } = baum();
    s().addOption(wurzel);
    s().addOption(wurzel);
    zeige();
    await warte();
    const status = () => host.querySelector('[role="status"]')!.textContent ?? '';
    act(() => void s().rueckgaengig());
    const erst = status();
    act(() => void s().rueckgaengig());
    const zweit = status();
    expect(erst.trim()).toBe('Rückgängig: Option angelegt');
    expect(zweit.trim()).toBe(erst.trim());
    expect(zweit).not.toBe(erst);
  });

  it('Entf auf einer Platzhalter-Frage löscht nichts und zeigt keine Meldung', async () => {
    const { b } = baum();
    s().selectNode(b.nodeId);
    zeige();
    await warte();
    const vorher = s().nodes.length;
    taste(document.body, 'Delete');
    expect(s().nodes.length).toBe(vorher);
    expect(s().meldung).toBeNull();
    expect(s().verlauf.zurueck).toHaveLength(0);
  });
});

describe('S3-1: „Neu“ doppelt', () => {
  const neu = () => host.querySelector<HTMLButtonElement>('header button[title="Neu"]')!;

  it('Doppelklick auf „Neu“: genau ein Schritt, Rückgängig bringt den alten Baum zurück', async () => {
    const { a } = baum();
    zeige();
    await warte();
    klick(neu());
    klick(neu());
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Neu begonnen']);
    klick(kopf('Rückgängig'));
    expect(s().edges.some((e) => e.id === a.edgeId)).toBe(true);
    expect(s().nodes.length).toBe(3); // Wurzel und die beiden Ziele
  });

  it('„Neu“ auf dem leeren Erststart: kein Schritt, keine Meldung', async () => {
    zeige();
    await warte();
    klick(neu());
    expect(s().verlauf.zurueck).toHaveLength(0);
    expect(host.querySelector('[data-meldung]')).toBeNull();
    expect(kopf('Rückgängig').disabled).toBe(true);
  });
});

describe('EE1/TB1: ein Schritt je Feld bis zum Fokusverlust', () => {
  it('Titel: Fokus weg und wieder tippen ergibt zwei Schritte', async () => {
    baum();
    zeige();
    await warte();
    const titel = host.querySelector<HTMLInputElement>('header input')!;
    act(() => titel.focus());
    tippe(titel, 'E');
    tippe(titel, 'Ein');
    act(() => titel.blur());
    act(() => titel.focus());
    tippe(titel, 'Eine');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Titel geändert', 'Titel geändert']);
    klick(kopf('Rückgängig'));
    expect(s().title).toBe('Ein');
  });

  it('Argument: Fokus weg und wieder tippen ergibt zwei Schritte', async () => {
    const { a } = baum();
    s().selectEdge(a.edgeId);
    zeige();
    await warte();
    const aside = host.querySelector('aside')!;
    klick(knopf('Argument dafür', aside)!);
    const feld = aside.querySelector<HTMLInputElement>('input[placeholder="Was spricht dafür?"]')!;
    act(() => feld.focus());
    tippe(feld, 'Sonne');
    act(() => feld.blur());
    act(() => feld.focus());
    tippe(feld, 'Sonne!');
    expect(s().verlauf.zurueck.map((x) => tr(x.name))).toEqual(['Argument angelegt', 'Argument geändert', 'Argument geändert']);
  });

  it('Tasten: Eingabehilfe-Ereignis allein entscheidet (tasteVon)', () => {
    const e = { key: 'z', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, isComposing: false, keyCode: 90, target: document.body };
    expect(tasteVon(e)).toBe('rueckgaengig');
    expect(tasteVon({ ...e, isComposing: true })).toBeNull();
    expect(tasteVon({ ...e, keyCode: 229 })).toBeNull();
  });
});
