import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ReactFlowProvider } from '@xyflow/react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { AuswertungInhalt, AuswertungLeiste, Reiterleiste } from './Auswertung';
import Toolbar from './Toolbar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function render(ui: React.ReactNode) {
  act(() => {
    root.render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
  });
}

function aufbauen() {
  const s = useDecisionStore.getState();
  s.newTree();
  s.schliesseAuswertung();
  const r = useDecisionStore.getState().nodes[0].id;
  const a = s.addNode(r, 'Tailnet über Caddy');
  const b = s.addNode(r, 'Nur lokal');
  s.addNode(r, 'Noch offen');
  const edges = useDecisionStore.getState().edges;
  s.updateEdge(edges.find((e) => e.target === a)!.id, {
    pros: [{ id: '1', text: '', weight: 3 }, { id: '2', text: '', weight: 2 }],
    cons: [{ id: '3', text: '', weight: 2 }],
  });
  s.updateEdge(edges.find((e) => e.target === b)!.id, {
    pros: [{ id: '4', text: '', weight: 2 }],
    cons: [{ id: '5', text: '', weight: 1 }],
  });
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  aufbauen();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('Auswertung: Leiste und Inhalt', () => {
  it('Satz, Liste, Legende, Textalternative für Balken (AW-26, AW-31, AW-54)', () => {
    render(<AuswertungInhalt handy={false} />);
    expect(host.textContent).toContain('Tailnet über Caddy liegt vorne, 2 Punkte vor Nur lokal.');
    const liste = host.querySelector('ol[aria-label="Rangfolge der Optionen"]')!;
    expect(liste.querySelectorAll('li')).toHaveLength(3);
    const erste = liste.querySelector('li')!;
    expect(erste.textContent).toContain('Vorne');
    expect(erste.textContent).toContain('Wertung +3');
    expect(erste.textContent).toContain('dagegen 2');
    expect(erste.textContent).toContain('dafür 5');
    expect(erste.querySelector('[aria-hidden="true"]')).not.toBeNull();
    expect(liste.textContent).toContain('noch nicht bewertet');
  });

  it('Satz liegt in einem aria-live-Bereich (AW-53)', () => {
    render(<AuswertungInhalt handy={false} />);
    const live = host.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toContain('liegt vorne');
  });

  it('Auswahlfeld hat die Beschriftung „Frage“ (AW-11) und Knopf „Im Baum zeigen“ (AW-33)', () => {
    render(<AuswertungInhalt handy={false} />);
    const select = host.querySelector('select')!;
    expect(host.querySelector(`label[for="${select.id}"]`)?.textContent).toBe('Frage');
    expect([...host.querySelectorAll('button')].some((b) => b.textContent === 'Im Baum zeigen')).toBe(true);
    expect(host.textContent).toContain('So wird gerechnet: leicht zählt 1, mittel 2, stark 3 Punkte. Punkte dafür minus Punkte dagegen.');
  });

  it('Leiste: aside mit Überschrift, Schließen-Knopf mit Namen (AW-5, AW-52)', () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(<AuswertungLeiste inert={false} />);
    const aside = host.querySelector('aside#auswertung')!;
    const h2 = host.querySelector('h2')!;
    expect(aside.getAttribute('aria-labelledby')).toBe(h2.id);
    expect(h2.getAttribute('tabindex')).toBe('-1');
    const x = host.querySelector('button[aria-label="Auswertung schließen"]')!;
    act(() => x.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(useDecisionStore.getState().auswertungOffen).toBe(false);
  });

  it('Esc in der Leiste schließt sie (AW-5)', () => {
    useDecisionStore.getState().oeffneAuswertung();
    render(<AuswertungLeiste inert={false} />);
    const select = host.querySelector('select')!;
    act(() => select.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(useDecisionStore.getState().auswertungOffen).toBe(false);
  });

  it('Leertext bei einer Frage ohne Option (AW-29)', () => {
    const s = useDecisionStore.getState();
    const leer = s.edges[0].target;
    s.oeffneAuswertung();
    s.setAuswertungFrage(leer);
    render(<AuswertungInhalt handy={false} />);
    expect(host.textContent).toContain('Diese Frage hat noch keine Optionen.');
    expect(host.querySelector('ol')).toBeNull();
  });
});

describe('Auswertung: Kopfleisten-Knopf und Reiter', () => {
  it('Knopf schaltet und trägt aria-expanded / aria-controls (AW-2)', () => {
    render(<Toolbar />);
    const knopf = host.querySelector<HTMLButtonElement>('button#auswertung-knopf')!;
    expect(knopf.getAttribute('aria-controls')).toBe('auswertung');
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    act(() => knopf.click());
    expect(useDecisionStore.getState().auswertungOffen).toBe(true);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    act(() => knopf.click());
    expect(useDecisionStore.getState().auswertungOffen).toBe(false);
  });

  it('Symbol-Knöpfe der Kopfleiste haben Namen für Screenreader', () => {
    render(<Toolbar />);
    const namen = [...host.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent);
    for (const n of ['Kurz', 'Normal', 'Alles', 'Neu', 'Laden', 'Speichern']) expect(namen).toContain(n);
  });

  it('Reiterleiste: tablist, aria-selected, Pfeiltasten wechseln (AW-56)', () => {
    render(<Reiterleiste />);
    const liste = host.querySelector('[role="tablist"]')!;
    expect(liste.getAttribute('aria-label')).toBe('Ansicht');
    const tabs = [...host.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    act(() => tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(useDecisionStore.getState().reiter).toBe('auswertung');
    expect(useDecisionStore.getState().auswertungOffen).toBe(true);
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
  });
});
