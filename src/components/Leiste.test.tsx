import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ReactFlowProvider } from '@xyflow/react';
import { useDecisionStore } from '@/store/useDecisionStore';
import SidePanel from './SidePanel';
import DetailSlider from './DetailSlider';
import Toolbar from './Toolbar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const s = () => useDecisionStore.getState();

function render(ui: React.ReactNode) {
  act(() => {
    root.render(<ReactFlowProvider>{ui}</ReactFlowProvider>);
  });
}
const klick = (el: Element) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const taste = (el: Element, key: string) =>
  act(() => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
const knoepfe = () => [...host.querySelectorAll('button')];

const ABGELOEST = /Knoten|Kante|Kind|Alternative|Entscheidungspunkt|Pro-|Contra-|Gewichtung|Sterne|Simpel|Detail\b/;

function baum() {
  s().newTree();
  const wurzel = s().nodes[0].id;
  s().updateNode(wurzel, { question: 'Wo soll es laufen?' });
  const a = s().addNode(wurzel, 'Tailnet');
  s().updateNode(a, { question: 'Welche Adresse?' });
  const edge = s().edges.find((e) => e.target === a)!;
  s().updateEdge(edge.id, {
    pros: [{ id: 'p1', text: 'Bequem', weight: 3 }],
    cons: [{ id: 'c1', text: 'Aufwand', weight: 1 }, { id: 'c2', text: 'Seltsam', weight: 4 }],
  });
  return { wurzel, a, edgeId: edge.id };
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('Leiste „Option“ (LB-34, LB-68 bis LB-73, LB-85)', () => {
  it('aside mit Überschrift „Option“, Bezug und Schließen-Knopf mit Namen', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const aside = host.querySelector('aside')!;
    const h2 = host.querySelector('h2')!;
    expect(aside.getAttribute('aria-labelledby')).toBe(h2.id);
    expect(h2.textContent).toBe('Option');
    expect(aside.textContent).toContain('zur Frage „Wo soll es laufen?“');
    const x = host.querySelector('button[aria-label="Schließen"]') as HTMLButtonElement;
    expect(x).not.toBeNull();
    klick(x);
    expect(s().selectedEdgeId).toBeNull();
  });

  it('liegt unter der Kopfleiste, nicht bei top: 0 am Fenster (LB-67)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const klassen = host.querySelector('aside')!.className;
    expect(klassen).toContain('absolute');
    expect(klassen).not.toContain('fixed');
  });

  it('Felder in der Reihenfolge der Spec, jedes Feld mit <label>', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const namen = [...host.querySelectorAll('label, [role="group"] > span')].map((e) => e.textContent);
    expect(namen).toEqual(['Name der Option', 'Warum diese Option?', 'Dafür', 'Dagegen']);
    const name = host.querySelector('input.field-input') as HTMLInputElement;
    expect(host.querySelector(`label[for="${name.id}"]`)?.textContent).toBe('Name der Option');
    expect(name.placeholder).toBe('Wie heißt die Option?');
    const warum = host.querySelector('textarea') as HTMLTextAreaElement;
    expect(warum.placeholder).toBe('Kurz in eigenen Worten');
    expect(host.textContent).toContain('Argument dafür');
    expect(host.textContent).toContain('Argument dagegen');
  });

  it('Reihenfolge nach LB-69: Name, Warum, Dafür, Dagegen, Wertung dieser Option, Folgefrage, Option löschen (S2-2)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const text = host.querySelector('aside')!.textContent!;
    const stellen = ['Name der Option', 'Warum diese Option?', 'Dafür', 'Dagegen', 'Wertung dieser Option', 'Zur Folgefrage', 'Option löschen'].map(
      (t) => text.indexOf(t),
    );
    expect(stellen.every((i) => i >= 0)).toBe(true);
    expect([...stellen].sort((x, y) => x - y)).toEqual(stellen);
  });

  it('ohne Argumente steht der Leertext vor der Folgefrage (S2-2), „+ Folgefrage“ ebenso', () => {
    const { wurzel } = baum();
    const neu = s().addOption(wurzel);
    s().selectEdge(neu.edgeId);
    render(<SidePanel />);
    const text = host.querySelector('aside')!.textContent!;
    expect(text.indexOf('Noch keine Argumente')).toBeGreaterThan(0);
    expect(text.indexOf('Noch keine Argumente')).toBeLessThan(text.indexOf('Folgefrage'));
    expect(text.indexOf('Folgefrage')).toBeLessThan(text.indexOf('Option löschen'));
  });

  it('Knöpfe der Leiste: Höhe 36 px am Rechner (min-h-9, ohne Innenabstand oben und unten, der sie höher machte), 44 px am Handy (LB-25, S2-3)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const loeschen = knoepfe().find((b) => b.textContent?.trim() === 'Option löschen')!;
    const folge = knoepfe().find((b) => b.textContent?.includes('Zur Folgefrage'))!;
    for (const b of [loeschen, folge]) {
      expect(b.className).toMatch(/\bmin-h-9\b/);
      expect(b.className).toContain('max-md:min-h-11');
      // 36 px = min-h-9; ein Innenabstand von 8 px (py-2) machte sie 38 px hoch
      expect(b.className).not.toMatch(/\bpy-(2|3|4)\b/);
    }
  });

  it('Gewicht: drei Felder leicht / mittel / stark, gewähltes ist aria-checked', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const gruppe = host.querySelector('[role="radiogroup"][aria-label="Gewicht von „Bequem“"]')!;
    const radios = [...gruppe.querySelectorAll('[role="radio"]')];
    expect(radios.map((r) => r.textContent)).toEqual(['leicht', 'mittel', 'stark']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true']);
    expect(radios.map((r) => r.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);
  });

  it('Klick auf ein Feld speichert 1, 2 oder 3 (Dateiformat bleibt Zahl)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const radios = () => [...host.querySelector('[role="radiogroup"]')!.querySelectorAll('[role="radio"]')];
    klick(radios()[0]);
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros[0].weight).toBe(1);
    klick(radios()[1]);
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros[0].weight).toBe(2);
    klick(radios()[2]);
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros[0].weight).toBe(3);
  });

  it('Pfeil rechts/links wechselt das Gewicht, rundherum', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const radios = () => [...host.querySelector('[role="radiogroup"]')!.querySelectorAll('[role="radio"]')];
    taste(radios()[2], 'ArrowRight');
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros[0].weight).toBe(1);
    taste(radios()[0], 'ArrowLeft');
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros[0].weight).toBe(3);
  });

  it('Eigener Wert (4): kein Feld gewählt, „eigener Wert 4“, gerechnet wird mit 4 (LB-34a)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const gruppen = [...host.querySelectorAll('[role="radiogroup"]')];
    const seltsam = gruppen.find((g) => g.getAttribute('aria-label') === 'Gewicht von „Seltsam“')!;
    expect([...seltsam.querySelectorAll('[role="radio"]')].map((r) => r.getAttribute('aria-checked'))).toEqual([
      'false',
      'false',
      'false',
    ]);
    expect(host.textContent).toContain('eigener Wert 4');
    // dafür 3, dagegen 1 + 4 = 5 → -2
    expect(host.textContent).toContain('Wertung dieser Option: -2');
    expect(host.textContent).toContain('(dafür 3, dagegen 5)');
    // Anzeige verändert nichts in den Daten (LB-92)
    expect(s().edges.find((e) => e.id === edgeId)!.data!.cons[1].weight).toBe(4);
  });

  it('Ohne Argumente steht der Hinweis statt einer Wertung (LB-34c)', () => {
    baum();
    const leer = s().addNode(s().nodes[0].id);
    const edge = s().edges.find((e) => e.target === leer)!;
    s().selectEdge(edge.id);
    render(<SidePanel />);
    expect(host.textContent).toContain(
      'Noch keine Argumente. In der Auswertung zählt die Option erst mit einem Argument.',
    );
    expect(host.textContent).not.toContain('Wertung dieser Option');
  });

  it('Ein neues Argument startet mit „leicht“ (1) und bekommt den Fokus (LB-34, LB-72)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const knopf = knoepfe().find((b) => b.textContent === 'Argument dafür')!;
    klick(knopf);
    const pros = s().edges.find((e) => e.id === edgeId)!.data!.pros;
    expect(pros).toHaveLength(2);
    expect(pros[1].weight).toBe(1);
    expect(document.activeElement).toBe(host.querySelectorAll('input[placeholder="Was spricht dafür?"]')[1]);
  });

  it('× am Argument hat 32 px, einen Namen mit dem Text und entfernt es (LB-73)', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const x = host.querySelector('button[aria-label="Argument „Bequem“ entfernen"]') as HTMLButtonElement;
    expect(x).not.toBeNull();
    expect(x.className).toContain('md:h-8');
    expect(x.className).toContain('md:w-8');
    klick(x);
    expect(s().edges.find((e) => e.id === edgeId)!.data!.pros).toHaveLength(0);
  });

  it('keine Sterne, keine Summe-Zeilen, keine abgelösten Wörter, keine Symbole vor den Feldnamen', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const sichtbar = host.textContent ?? '';
    const aria = [...host.querySelectorAll('[aria-label],[title],[placeholder]')]
      .map((e) => `${e.getAttribute('aria-label')} ${e.getAttribute('title')} ${e.getAttribute('placeholder')}`)
      .join(' ');
    expect(sichtbar + aria).not.toMatch(ABGELOEST);
    expect(sichtbar).not.toMatch(/Summe|Gesamtwertigkeit/);
    expect(host.querySelector('.lucide-star')).toBeNull();
    expect(host.innerHTML).not.toMatch(/uppercase/);
  });
});

describe('Leiste „Frage“ (LB-50, LB-69, LB-70, Löschen in Rot mit Browser-Dialog)', () => {
  it('Überschrift „Frage“, Bezug „nach der Option …“; Reihenfolge Frage, Bemerkung, Farbe', () => {
    const { a } = baum();
    s().selectNode(a);
    render(<SidePanel />);
    expect(host.querySelector('h2')!.textContent).toBe('Frage');
    expect(host.querySelector('aside')!.textContent).toContain('nach der Option „Tailnet“');
    const namen = [...host.querySelectorAll('label, [role="group"] > span')].map((e) => e.textContent);
    expect(namen).toEqual(['Frage', 'Bemerkung', 'Farbe']);
    const felder = [...host.querySelectorAll('textarea')].map((t) => t.placeholder);
    expect(felder).toEqual(['Wie lautet die Frage?', 'Was man dazu wissen sollte']);
    expect(host.textContent).toContain(
      'Gilt für diese Frage und alles dahinter. Die erste Frage übernimmt die Farbe.',
    );
  });

  it('Wurzel: kein Bezug, kein Löschen', () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    render(<SidePanel />);
    expect(host.querySelector('h2')!.parentElement!.querySelector('p')).toBeNull();
    expect(knoepfe().some((b) => b.textContent?.includes('löschen'))).toBe(false);
  });

  it('vier Farbfelder Grau, Hellgrau, Grün, Gelb mit aria-pressed', () => {
    const { a } = baum();
    s().updateNode(a, { colorIndex: 1 });
    s().selectNode(a);
    render(<SidePanel />);
    const farben = knoepfe().filter((b) => b.hasAttribute('aria-pressed'));
    expect(farben.map((b) => b.getAttribute('aria-label'))).toEqual(['Grau', 'Hellgrau', 'Grün', 'Gelb']);
    expect(farben.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);
    expect(farben.map((b) => b.title)).toEqual(['Grau', 'Hellgrau', 'Grün', 'Gelb']);
  });

  it('Klick auf ein Farbfeld färbt die Frage und alles dahinter, nicht davor (LB-50)', () => {
    const { wurzel, a } = baum();
    const c = s().addNode(a);
    s().selectNode(a);
    render(<SidePanel />);
    klick(knoepfe().find((b) => b.getAttribute('aria-label') === 'Grün')!);
    const farbe = (id: string) => s().nodes.find((n) => n.id === id)!.data.colorIndex;
    expect(farbe(a)).toBe(2);
    expect(farbe(c)).toBe(2);
    expect(farbe(wurzel)).toBe(2); // E11: Wurzel übernimmt die letzte Färbung
  });

  it('Wurzel: keine Farbfelder, nur Hinweistext (E11)', () => {
    const { wurzel } = baum();
    s().selectNode(wurzel);
    render(<SidePanel />);
    expect(knoepfe().some((b) => b.getAttribute('aria-label') === 'Grün')).toBe(false);
    // R11-K2: der Feldname „Farbe“ bleibt in der Leiste der Wurzel stehen
    const namen = [...host.querySelectorAll('label, .lb-feldname')].map((e) => e.textContent);
    expect(namen).toEqual(['Frage', 'Bemerkung', 'Farbe']);
    expect(host.textContent).toContain(
      'Die erste Frage hat keine eigene Farbwahl. Sie übernimmt die Farbe, sobald du eine andere Frage färbst.',
    );
  });

  it('Löschen: „Frage löschen“ grau (kein Rot), sofort, ohne Browser-Dialog (LB-25, LB-26)', () => {
    const { a } = baum();
    s().addNode(a);
    s().selectNode(a);
    render(<SidePanel />);
    const knopf = knoepfe().find((b) => b.textContent === 'Frage löschen')!;
    expect(knopf.className).not.toMatch(/rose|red/);
    expect(knopf.className).toContain('border-lb-rahmen');
    expect(knopf.className).toContain('text-aw-text');
    const confirm = vi.spyOn(window, 'confirm');
    klick(knopf);
    expect(confirm).not.toHaveBeenCalled();
    // LB-23: Die Frage bleibt als Platzhalter, ihre Optionen und alles dahinter sind weg
    expect(s().nodes).toHaveLength(2);
    expect(s().edges).toHaveLength(1);
    expect(s().nodes.find((n) => n.id === a)!.data).toEqual({ question: '', remark: '' });
  });

  it('geschlossen: inert und aria-hidden, damit nichts darin fokussierbar ist', () => {
    baum();
    render(<SidePanel />);
    const aside = host.querySelector('aside')!;
    expect(aside.getAttribute('aria-hidden')).toBe('true');
    expect(aside.hasAttribute('inert')).toBe(true);
  });
});

describe('Kopfleiste (Wörter)', () => {
  it('Darstellung heißt Kurz / Normal / Alles, die Gruppe „Darstellung“', () => {
    render(<DetailSlider />);
    const gruppe = host.querySelector('[role="group"]')!;
    expect(gruppe.getAttribute('aria-label')).toBe('Darstellung');
    expect([...gruppe.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Kurz',
      'Normal',
      'Alles',
    ]);
  });

  it('Titelfeld heißt „Titel der Entscheidung“ ohne Auslassungspunkte', () => {
    render(<Toolbar />);
    const titel = host.querySelector('input')!;
    expect(titel.placeholder).toBe('Titel der Entscheidung');
    expect(titel.getAttribute('aria-label')).toBe('Titel der Entscheidung');
  });
});

describe('Esc schließt die Leiste (LB-74)', () => {
  const esc = (el: Element) => {
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => {
      el.dispatchEvent(e);
    });
    return e;
  };

  it('Fokus im Namensfeld einer Option: Esc schließt, Fokus liegt auf der Option im Baum', () => {
    const { edgeId } = baum();
    const weg = document.createElement('div');
    weg.className = 'react-flow__edge';
    weg.setAttribute('data-id', edgeId);
    weg.tabIndex = 0;
    document.body.appendChild(weg);
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const feld = host.querySelector<HTMLInputElement>('input')!;
    act(() => feld.focus());
    expect(document.activeElement).toBe(feld);
    const e = esc(feld);
    expect(e.defaultPrevented).toBe(true);
    expect(s().selectedEdgeId).toBeNull();
    expect(s().selectedNodeId).toBeNull();
    expect(host.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true');
    expect(document.activeElement).toBe(weg);
    weg.remove();
  });

  it('Leiste „Frage“: Esc schließt, Fokus liegt auf der Frage im Baum', () => {
    const { a } = baum();
    const knoten = document.createElement('div');
    knoten.className = 'react-flow__node';
    knoten.setAttribute('data-id', a);
    knoten.tabIndex = 0;
    document.body.appendChild(knoten);
    s().selectNode(a);
    render(<SidePanel />);
    const feld = host.querySelector<HTMLTextAreaElement>('textarea')!;
    act(() => feld.focus());
    esc(feld);
    expect(s().selectedNodeId).toBeNull();
    expect(document.activeElement).toBe(knoten);
    knoten.remove();
  });

  it('andere Tasten schließen nicht; bei geschlossener Leiste passiert nichts', () => {
    const { edgeId } = baum();
    s().selectEdge(edgeId);
    render(<SidePanel />);
    const feld = host.querySelector<HTMLInputElement>('input')!;
    taste(feld, 'Tab');
    taste(feld, 'a');
    expect(s().selectedEdgeId).toBe(edgeId);
    act(() => s().clearSelection());
    const e = esc(host.querySelector('aside')!);
    expect(e.defaultPrevented).toBe(false);
  });
});

