import { describe, it, expect, beforeEach, afterEach, beforeAll } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ReactFlowProvider } from '@xyflow/react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { validateFileSchema } from '@/utils/fileIO';
import Canvas from './Canvas';
import NodeEditor from './NodeEditor';

/**
 * Baum im Browser-ähnlichen Aufbau (jsdom): echte Canvas mit React Flow, echte Fragekarten und Optionen.
 * jsdom misst nichts; deshalb bekommen die Fragen feste Maße und Anschlusspunkte, sonst zeichnet React Flow
 * keine Wege.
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
});

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

/** Wurzel (Farbe `wurzelFarbe`) mit einer Option `optionName` zur Folgefrage (Farbe `folgeFarbe`). */
function baum(opts: { wurzel?: string; option?: string; folge?: string; wurzelFarbe?: unknown; folgeFarbe?: unknown } = {}) {
  s().newTree();
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: opts.wurzel ?? 'Wo hosten?' });
  const folge = s().addNode(wurzel, opts.option ?? 'Tailnet');
  s().updateNode(folge, { question: opts.folge ?? 'Welche Adresse?' });
  const daten = (v: unknown) => (v === undefined ? {} : { colorIndex: v as number });
  s().updateNode(wurzel, daten(opts.wurzelFarbe));
  s().updateNode(folge, daten(opts.folgeFarbe));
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
  return { wurzel, folge, edgeId: s().edges[0].id };
}

function zeige() {
  act(() => {
    root.render(
      <ReactFlowProvider>
        <Canvas />
      </ReactFlowProvider>,
    );
  });
}
const knoten = (id: string) => host.querySelector<HTMLElement>(`.react-flow__node[data-id="${id}"]`)!;
const weg = (id: string) => host.querySelector<HTMLElement>(`.react-flow__edge[data-id="${id}"]`)!;
const karte = (id: string) => knoten(id).firstElementChild as HTMLElement;
const linie = (id: string) => weg(id).querySelector('path')!.getAttribute('stroke');

describe('Baum: Vorlese-Namen und Wörter (LB-48, LB-83)', () => {
  it('Fragen heißen „Frage“, Optionen „Option“ (nicht „node“/„edge“), mit Namen je Frage und Option', () => {
    const { wurzel, folge, edgeId } = baum();
    zeige();
    expect(knoten(wurzel).getAttribute('aria-roledescription')).toBe('Frage');
    expect(knoten(folge).getAttribute('aria-roledescription')).toBe('Frage');
    expect(weg(edgeId).getAttribute('aria-roledescription')).toBe('Option');
    for (const el of host.querySelectorAll('[aria-roledescription]')) {
      expect(['Frage', 'Option']).toContain(el.getAttribute('aria-roledescription'));
    }
    expect(knoten(wurzel).getAttribute('aria-label')).toBe('Frage: Wo hosten?, 1 Option');
    expect(knoten(folge).getAttribute('aria-label')).toBe('Frage: Welche Adresse?, 0 Optionen');
    expect(weg(edgeId).getAttribute('aria-label')).toBe('Option: Tailnet, noch nicht bewertet');
  });

  it('React-Flow-Texte sind deutsch: Beschreibungen, Steuerung, Übersicht', () => {
    const { wurzel, edgeId } = baum();
    zeige();
    const beschr = (el: Element) => host.querySelector(`#${el.getAttribute('aria-describedby')}`)?.textContent;
    expect(beschr(knoten(wurzel))).toBe('Enter wählt die Frage aus.');
    expect(beschr(weg(edgeId))).toBe('Enter wählt die Option aus.');
    const namen = [...host.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'));
    for (const n of ['Ansicht steuern', 'Vergrößern', 'Verkleinern', 'Ganzen Baum zeigen']) {
      expect(namen).toContain(n);
    }
    expect(host.querySelector('.react-flow__minimap title')?.textContent).toBe('Übersicht');
    // nur sichtbarer Text und Namen, nicht Klassennamen wie „react-flow__minimap“
    const texte = [
      host.textContent ?? '',
      ...[...host.querySelectorAll('[aria-label],[title]')].map((e) => `${e.getAttribute('aria-label')} ${e.getAttribute('title')}`),
      ...[...host.querySelectorAll('[id^="react-flow__"]')].map((e) => e.textContent ?? ''),
    ].join('\n');
    expect(texte).not.toMatch(/Press Enter|Edge from|Zoom (in|out)|Fit View|Mini ?Map|Control Panel|Toggle/i);
  });

  it('Eine Frage ohne Text zeigt „Frage ohne Text“, eine Option ohne Namen „Option ohne Namen“', () => {
    const { wurzel, edgeId } = baum({ wurzel: '', option: '' });
    zeige();
    expect(karte(wurzel).textContent).toContain('Frage ohne Text');
    expect(karte(wurzel).textContent).not.toContain('Neue Frage');
    expect(weg(edgeId).textContent).toContain('Option ohne Namen');
    expect(weg(edgeId).textContent).not.toContain('Alternative');
    expect(weg(edgeId).getAttribute('aria-label')).toBe('Option: Option ohne Namen, noch nicht bewertet');
  });

  it('Die Karte trägt keinen „Klicken zum Bearbeiten“-Text und kein „Neue Alternative“', () => {
    baum();
    zeige();
    expect(host.textContent).not.toMatch(/Klicken zum|Neue Alternative/);
  });

  it('Die Anzeige-Namen landen nicht im gespeicherten Baum', () => {
    baum();
    zeige();
    const datei = JSON.parse(JSON.stringify(s().toFileSchema()));
    for (const n of datei.nodes) expect(Object.keys(n)).not.toEqual(expect.arrayContaining(['ariaLabel']));
    expect(JSON.stringify(datei)).not.toMatch(/ariaLabel|domAttributes|roledescription/);
  });
});

describe('Baum: Farben (LB-52, LB-53, LB-51)', () => {
  it('Farbe 0 ist Grau, Farbe 1 (früher Blau) Hellgrau; Weg zeigt die Farbe der Zielfrage', () => {
    const { wurzel, folge, edgeId } = baum({ wurzelFarbe: 0, folgeFarbe: 1 });
    zeige();
    expect(karte(wurzel).className).toContain('bg-[#262626]');
    expect(karte(folge).className).toContain('bg-[#3a3a3a]');
    expect(linie(edgeId)).toBe('#a3a3a3');
  });

  it.each([
    [2, 'bg-[#064e3b]', '#10b981'],
    [3, 'bg-[#78350f]', '#f59e0b'],
    [0, 'bg-[#262626]', '#737373'],
  ])('Farbe %i: Karte %s, Weg %s', (index, bg, strich) => {
    const { folge, edgeId } = baum({ folgeFarbe: index });
    zeige();
    expect(karte(folge).className).toContain(bg);
    expect(linie(edgeId)).toBe(strich);
  });

  it('Rechtsklick auf eine Frage färbt nicht und unterdrückt das Browser-Menü', () => {
    const { folge } = baum({ folgeFarbe: 1 });
    zeige();
    const vorher = JSON.stringify(s().nodes.map((n) => n.data));
    let ereignis!: MouseEvent;
    act(() => {
      ereignis = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      karte(folge).dispatchEvent(ereignis);
    });
    expect(ereignis.defaultPrevented).toBe(true);
    expect(JSON.stringify(s().nodes.map((n) => n.data))).toBe(vorher);
    expect(s().nodes.find((n) => n.id === folge)!.data.colorIndex).toBe(1);
    expect(karte(folge).className).toContain('bg-[#3a3a3a]');
  });
});

describe('Ungültiger colorIndex stürzt nicht ab (N-6, Abschnitt M)', () => {
  const ungueltig: [string, unknown][] = [
    ['7', 7],
    ['4', 4],
    ['−1', -1],
    ['1,5', 1.5],
    ['Text', 'rot'],
    ['Zahl als Text', '2'],
    ['null', null],
    ['NaN', NaN],
    ['fehlt', undefined],
  ];

  it.each(ungueltig)('colorIndex %s: Baum zeigt Standardfarbe Grau, Wert bleibt unverändert', (_n, wert) => {
    const { wurzel, folge, edgeId } = baum({ wurzelFarbe: wert, folgeFarbe: wert });
    const vorher = JSON.stringify(s().nodes.map((n) => n.data));
    expect(() => zeige()).not.toThrow();
    expect(karte(wurzel).className).toContain('bg-[#262626]');
    expect(karte(folge).className).toContain('bg-[#262626]');
    expect(linie(edgeId)).toBe('#737373');
    expect(JSON.stringify(s().nodes.map((n) => n.data))).toBe(vorher);
  });

  it.each(ungueltig)('Leiste „Frage“ bei colorIndex %s: öffnet, „Grau“ ist gewählt, nichts umgeschrieben', (_n, wert) => {
    const { folge } = baum({ folgeFarbe: wert });
    const vorher = JSON.stringify(s().nodes.map((n) => n.data));
    act(() => root.render(<NodeEditor nodeId={folge} />));
    const gedrueckt = [...host.querySelectorAll('button[aria-pressed="true"]')].map((b) => b.getAttribute('aria-label'));
    expect(gedrueckt).toEqual(['Grau']);
    expect(JSON.stringify(s().nodes.map((n) => n.data))).toBe(vorher);
  });

  it('Datei mit ungültigem colorIndex lädt, wird angezeigt und beim Speichern nicht umgeschrieben', () => {
    const { wurzel, folge } = baum();
    const datei = JSON.parse(JSON.stringify(s().toFileSchema()));
    datei.nodes.find((n: { id: string }) => n.id === wurzel).data.colorIndex = 7;
    datei.nodes.find((n: { id: string }) => n.id === folge).data.colorIndex = -1;
    s().newTree();
    s().loadTree(validateFileSchema(datei));
    s().setNodes(s().nodes.map((n) => ({ ...n, width: 200, height: 60, measured: { width: 200, height: 60 } }) as never));
    expect(() => zeige()).not.toThrow();
    expect(karte(wurzel).className).toContain('bg-[#262626]');
    const gespeichert = JSON.parse(JSON.stringify(s().toFileSchema()));
    expect(gespeichert.nodes.find((n: { id: string }) => n.id === wurzel).data.colorIndex).toBe(7);
    expect(gespeichert.nodes.find((n: { id: string }) => n.id === folge).data.colorIndex).toBe(-1);
  });
});
