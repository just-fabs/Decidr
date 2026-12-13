import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ReactFlowProvider, Position, type EdgeProps, type Edge } from '@xyflow/react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { DecisionEdgeData } from '@/types';
import App from '@/App';
import { merkeIntroGesehen } from '@/intro/merker';
import { AuswertungLeiste } from './Auswertung';
import DecisionEdge from './DecisionEdge';
import Toolbar from './Toolbar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// React Flow braucht ResizeObserver; jsdom hat keinen.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', RO);
vi.stubGlobal('DOMMatrixReadOnly', class { m22 = 1; });
if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

let host: HTMLDivElement;
let root: Root;
let wurzel: string;
let kanten: { vorne: string; hinten: string };

function render(ui: React.ReactNode) {
  act(() => {
    root.render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
  });
}

function aufbauen() {
  const s = useDecisionStore.getState();
  s.newTree();
  s.schliesseAuswertung();
  s.clearSelection();
  wurzel = useDecisionStore.getState().nodes[0].id;
  const a = s.addNode(wurzel, 'Vorne-Option');
  const b = s.addNode(wurzel, 'Hinten-Option');
  const es = useDecisionStore.getState().edges;
  const ea = es.find((e) => e.target === a)!.id;
  const eb = es.find((e) => e.target === b)!.id;
  s.updateEdge(ea, { pros: [{ id: '1', text: '', weight: 3 }], cons: [] });
  s.updateEdge(eb, { pros: [{ id: '2', text: '', weight: 1 }], cons: [] });
  kanten = { vorne: ea, hinten: eb };
}

beforeEach(() => {
  localStorage.clear();
  merkeIntroGesehen(); // sonst startet der Erstlauf mit Beispielbaum (Intro IN-1)
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  aufbauen();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

/** Rendert genau einen Weg (ohne Baumfläche, die in jsdom nichts misst). */
function weg(id: string) {
  const e = useDecisionStore.getState().edges.find((x) => x.id === id)!;
  const props = {
    id,
    source: e.source,
    target: e.target,
    sourceX: 0,
    sourceY: 0,
    targetX: 200,
    targetY: 100,
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
    data: e.data,
    selected: false,
    animated: false,
    selectable: true,
    deletable: true,
    markerEnd: undefined,
  } as unknown as EdgeProps<Edge<DecisionEdgeData, 'decision'>>;
  return (
    <svg>
      <DecisionEdge {...props} />
    </svg>
  );
}

const stroke = () => host.querySelector('path')!.getAttribute('stroke');

describe('Markierung im Baum (AW-35)', () => {
  it('Weg zur vorderen Option ist orange, solange die Auswertung offen ist', () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(weg(kanten.vorne));
    expect(stroke()).toBe('#f97316');
  });

  it('bei geschlossener Auswertung gibt es keine Markierung', () => {
    render(weg(kanten.vorne));
    expect(stroke()).not.toBe('#f97316');
    act(() => useDecisionStore.getState().oeffneAuswertung());
    expect(stroke()).toBe('#f97316');
    act(() => useDecisionStore.getState().schliesseAuswertung());
    expect(stroke()).not.toBe('#f97316');
  });

  it('nur der Weg zur vorderen Option wird markiert, nicht der andere', () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(weg(kanten.hinten));
    expect(stroke()).not.toBe('#f97316');
  });
});

describe('Auswertungs-Leiste unter der Bearbeiten-Leiste (AW-7)', () => {
  it('ist inert, solange eine Frage oder ein Weg gewählt ist, danach wieder bedienbar', () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(<App />);
    const leiste = () => host.querySelector<HTMLElement>('aside#auswertung')!;
    expect(leiste()).not.toBeNull();
    expect(leiste().hasAttribute('inert')).toBe(false);

    act(() => useDecisionStore.getState().selectEdge(kanten.vorne));
    expect(leiste().hasAttribute('inert')).toBe(true);

    act(() => useDecisionStore.getState().clearSelection());
    expect(leiste().hasAttribute('inert')).toBe(false);

    act(() => useDecisionStore.getState().selectNode(wurzel));
    expect(leiste().hasAttribute('inert')).toBe(true);
  });
});

describe('Fokus nach dem Schließen (AW-51)', () => {
  const naechsterFrame = () =>
    act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });

  it('Schließen mit „×“ setzt den Fokus auf den Knopf „Auswertung“', async () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(
      <>
        <Toolbar />
        <AuswertungLeiste inert={false} />
      </>,
    );
    const x = host.querySelector<HTMLButtonElement>('button[aria-label="Auswertung schließen"]')!;
    act(() => x.focus());
    act(() => x.click());
    await naechsterFrame();
    expect(document.activeElement).toBe(document.getElementById('auswertung-knopf'));
  });

  it('Schließen mit Esc setzt den Fokus auf den Knopf „Auswertung“', async () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(
      <>
        <Toolbar />
        <AuswertungLeiste inert={false} />
      </>,
    );
    const select = host.querySelector('select')!;
    act(() => select.focus());
    act(() => select.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await naechsterFrame();
    expect(document.activeElement).toBe(document.getElementById('auswertung-knopf'));
  });
});
