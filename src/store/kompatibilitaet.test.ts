import { describe, it, expect, beforeEach } from 'vitest';
import { useDecisionStore } from '@/store/useDecisionStore';
import { validateFileSchema } from '@/utils/fileIO';
import { auswerten, fragenListe, wurzelId } from '@/utils/auswertung';
import datei from '@/utils/__fixtures__/main-datei.decidr.json';
import erwartet from '@/utils/__fixtures__/main-auswertung.json';

/**
 * Beide Dateien in `__fixtures__` sind auf `main` (73c67db) erzeugt worden, vor diesem Schritt:
 * `main-datei.decidr.json` mit `toFileSchema()`, `main-auswertung.json` mit `auswerten()` je Frage.
 * Beleg für LB-90 bis LB-93: alte Datei lädt, gleiche Auswertung, gleicher Inhalt beim Speichern.
 */
describe('Datei von main (vor „Leichter bauen“ Schritt 1)', () => {
  beforeEach(() => {
    useDecisionStore.getState().newTree();
  });

  it('lädt und ergibt für jede Frage dieselbe Auswertung wie auf main', () => {
    const file = validateFileSchema(JSON.parse(JSON.stringify(datei)));
    useDecisionStore.getState().loadTree(file);
    const { nodes, edges } = useDecisionStore.getState();
    const ids = fragenListe(nodes, edges, wurzelId(nodes, edges)).map((n) => n.id);
    expect(ids.length).toBe(Object.keys(erwartet).length);
    for (const id of ids) {
      expect(JSON.parse(JSON.stringify(auswerten(id, edges)))).toEqual(
        (erwartet as Record<string, unknown>)[id],
      );
    }
  });

  it('speichert denselben Baum mit demselben Inhalt (Format version 1, gleiche Felder, gleiche Werte)', () => {
    const file = validateFileSchema(JSON.parse(JSON.stringify(datei)));
    useDecisionStore.getState().loadTree(file);
    const gespeichert = useDecisionStore.getState().toFileSchema();
    expect(gespeichert.version).toBe(1);
    expect(Object.keys(gespeichert).sort()).toEqual(Object.keys(datei).sort());
    // Laden verändert nichts (LB-92), auch nicht colorIndex 1 (früher blau) oder die Gewichte (LB-93)
    expect(JSON.parse(JSON.stringify(gespeichert.nodes))).toEqual(datei.nodes);
    expect(JSON.parse(JSON.stringify(gespeichert.edges))).toEqual(datei.edges);
    expect(gespeichert.title).toBe(datei.title);
    expect(gespeichert.nodes.some((n) => n.data.colorIndex === 1)).toBe(true);
    const gewichte = gespeichert.edges.flatMap((e) => [...e.data!.pros, ...e.data!.cons]).map((i) => i.weight);
    expect(new Set(gewichte)).toEqual(new Set([1, 2, 3]));
  });
});
