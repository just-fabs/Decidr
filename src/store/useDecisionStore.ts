import { create } from 'zustand';
import type {
  DecisionStore,
  DecisionNode,
  DecisionEdge,
  ProConItem,
} from '@/types';
import { startFrageId } from '@/utils/auswertung';
import { TITEL_VORGABEN, folgefragenIds, istPlatzhalter, istTitelVorgabe, wurzelId } from '@/utils/baum';
import { tr, type Msg } from '@/i18n';
import { faerbeMitFolgefragen, meldungFrage, meldungOption } from '@/utils/woerter';
import {
  SCHRITT,
  buche,
  bucheText,
  gleicherStand,
  leererVerlauf,
  neueAnsicht,
  ohnePlaetze,
  rueckgaengig as verlaufRueckgaengig,
  schliesse,
  schnappschuss,
  wiederhole as verlaufWiederhole,
  type Schnappschuss,
  type Schrittart,
  type SchrittName,
} from '@/utils/verlauf';

function createId(): string {
  return `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// LB-66: Neue Fragen und neue Bäume beginnen leer; „Neue Frage“ gibt es nur noch in alten Dateien
function createEdgeId(): string {
  return `edge_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function createDefaultNode(id: string, question: string = ''): DecisionNode {
  return {
    id,
    type: 'decision',
    position: { x: 0, y: 0 },
    data: {
      question,
      remark: '',
    },
  };
}

function migrateProCon(value: unknown): ProConItem[] {
  if (Array.isArray(value)) return value as ProConItem[];
  if (typeof value === 'string' && value.trim()) {
    return [{ id: createId(), text: value, weight: 1 }];
  }
  return [];
}

function migrateEdges(edges: DecisionEdge[]): DecisionEdge[] {
  return edges.map((edge) => ({
    ...edge,
    data: {
      ...edge.data!,
      pros: migrateProCon(edge.data?.pros),
      cons: migrateProCon(edge.data?.cons),
    },
  }));
}

/** Zähler, damit auch zwei gleiche Ansagen oder Meldungen hintereinander als neu gelten */
let ansageZaehler = 0;
let meldungZaehler = 0;

/** Stand vor einem Ziehen mit der Maus (LB-35: ein Ziehen ist ein Schritt beim Loslassen) */
let ziehDavor: Schnappschuss | null = null;

const initialRootId = createId();

const initialNodes: DecisionNode[] = [
  createDefaultNode(initialRootId),
];

const initialEdges: DecisionEdge[] = [];

/** LB-35: Welche Eingabe in ein Textfeld welcher Schritt ist, wenn der Aufruf nichts anderes sagt */
function textArtNode(data: object): Schrittart | undefined {
  if ('question' in data) return { name: SCHRITT.frageGeaendert, feld: 'question' };
  if ('remark' in data) return { name: SCHRITT.bemerkungGeaendert, feld: 'remark' };
  return undefined;
}

function textArtEdge(data: object): Schrittart | undefined {
  if ('label' in data) return { name: SCHRITT.nameGeaendert, feld: 'label' };
  if ('reasoning' in data) return { name: SCHRITT.begruendungGeaendert, feld: 'reasoning' };
  return undefined;
}

export const useDecisionStore = create<DecisionStore>((set, get) => {
  const stand = (): Schnappschuss => schnappschuss(get());

  const sage = (msg: Msg) => ({ msg, nr: ++ansageZaehler });

  /**
   * Führt eine Änderung aus und legt sie als einen Schritt in den Verlauf (LB-35).
   * Ändert sich dabei nichts, entsteht kein Schritt. Ein neuer Schritt schließt die Meldung (LB-30).
   */
  const schritt = (name: SchrittName, aendern: () => void): boolean => {
    const davor = stand();
    const epoche = get().verlauf.epoche;
    aendern();
    const danach = stand();
    if (gleicherStand(davor, danach)) return false;
    set((state) => ({ verlauf: buche(state.verlauf, name, davor, danach, epoche), meldung: null }));
    return true;
  };

  /** Eingabe in ein Textfeld: ein Schritt je Feld, vom ersten Tastendruck, bis das Feld den Fokus verliert */
  const textSchritt = (schluessel: string, name: SchrittName, aendern: () => void): void => {
    const davor = stand();
    aendern();
    const danach = stand();
    const geaendert = !gleicherStand(davor, danach);
    set((state) => ({
      verlauf: bucheText(state.verlauf, schluessel, name, davor, danach),
      meldung: geaendert ? null : state.meldung,
    }));
  };

  /** Je nach Art ein einzelner Schritt oder eine Texteingabe; ohne Art kein Schritt (z. B. Beschriftung ziehen) */
  const mitArt = (art: Schrittart | undefined, vorn: string, aendern: () => void) => {
    if (!art) aendern();
    else if (art.feld) textSchritt(`${vorn}:${art.feld}`, art.name, aendern);
    else schritt(art.name, aendern);
  };

  const zeigeMeldung = (
    msg: Msg,
    art: 'geloescht' | 'neu',
    ziel: { typ: 'frage' | 'option'; id: string } | null,
  ) => set({ meldung: { nr: ++meldungZaehler, msg, art, ziel }, ansage: sage(msg) });

  /** LB-38, LB-39: zeigt einen Stand aus dem Verlauf; Zoom und Lage der Ansicht bleiben */
  const zeigeStand = (neu: Schnappschuss, neuAnordnen: boolean) => {
    set((state) => {
      const messwerte = new Map(state.nodes.map((n) => [n.id, n.measured]));
      // Fragen, die es noch gibt, behalten ihre Messwerte: React Flow muss sie nicht neu messen
      const nodes = neu.nodes.map((n) => {
        const gemessen = messwerte.get(n.id);
        return gemessen ? { ...n, measured: gemessen } : n;
      });
      const hatFrage = (id: string | null) => !!id && nodes.some((n) => n.id === id);
      const hatOption = (id: string | null) => !!id && neu.edges.some((e) => e.id === id);
      return {
        title: neu.title,
        nodes,
        edges: neu.edges,
        selectedNodeId: hatFrage(state.selectedNodeId) ? state.selectedNodeId : null,
        selectedEdgeId: hatOption(state.selectedEdgeId) ? state.selectedEdgeId : null,
        // LB-77: Gibt es die ausgewertete Frage nicht mehr, gilt die Wurzel
        auswertungFrageId: hatFrage(state.auswertungFrageId) ? state.auswertungFrageId : null,
        fokus: null,
        zeigeOption: null,
        optionAngelegtVon: null,
        meldung: null,
        neuAnordnen: neuAnordnen ? state.neuAnordnen + 1 : state.neuAnordnen,
      };
    });
  };

  return {
    // SP-27: Die Vorgabe kommt in der Sprache, die beim Start gilt, und ist danach Wert im Baum
    title: tr('kopf.titel.vorgabe'),
    nodes: initialNodes,
    edges: initialEdges,
    viewMode: 'normal',

    selectedNodeId: null,
    selectedEdgeId: null,

    auswertungOffen: false,
    auswertungFrageId: null,
    reiter: 'baum',

    fokus: null,
    einpassen: 0,
    zeigeOption: null,
    optionAngelegtVon: null,

    verlauf: leererVerlauf(),
    zieht: false,
    meldung: null,
    ansage: { msg: null, nr: 0 },
    neuAnordnen: 0,

    // LB-35: Titel ändern ist ein Schritt je Feld
    setTitle: (title) => textSchritt('titel', SCHRITT.titelGeaendert, () => set({ title })),

    // Die Darstellung ändert die Anordnung des Baums; ältere Schritte kennen die neue Anordnung nicht (LB-36: kein Schritt)
    setViewMode: (viewMode) =>
      set((state) => ({
        viewMode,
        verlauf: viewMode === state.viewMode ? state.verlauf : neueAnsicht(state.verlauf),
      })),

    // Roh und ohne Schritt; die Oberfläche legt Optionen über `addOption` an
    addNode: (parentNodeId, edgeLabel = '') => {
      const state = get();
      const newId = createId();
      const newNode = createDefaultNode(newId);

      if (parentNodeId === null) {
        set({ nodes: [newNode], edges: [] });
        return newId;
      }

      const newEdge: DecisionEdge = {
        id: createEdgeId(),
        source: parentNodeId,
        target: newId,
        type: 'decision',
        data: {
          label: edgeLabel,
          reasoning: '',
          pros: [],
          cons: [],
        },
      };

      set({
        nodes: [...state.nodes, newNode],
        edges: [...state.edges, newEdge],
      });

      return newId;
    },

    updateNode: (id, data, art) => {
      mitArt(art ?? textArtNode(data), id, () =>
        set((state) => ({
          nodes: state.nodes.map((node) =>
            node.id === id
              ? { ...node, data: { ...node.data, ...data } }
              : node
          ),
        })),
      );
    },

    // LB-3, LB-4, LB-6: genau eine Option mit leerem Namen, Ziel ist ein neuer Platzhalter.
    // Danach ist die neue Option gewählt, ihr Name bekommt den Fokus. Ist die Auswertung offen,
    // wird die Frage zur ausgewerteten (LB-9). LB-35: ein Schritt „Option angelegt“, LB-86: wird angesagt.
    addOption: (frageId) => {
      const newId = createId();
      const edgeId = createEdgeId();
      const newEdge: DecisionEdge = {
        id: edgeId,
        source: frageId,
        target: newId,
        type: 'decision',
        data: { label: '', reasoning: '', pros: [], cons: [] },
      };
      schritt(SCHRITT.optionAngelegt, () =>
        set((state) => ({
          nodes: [...state.nodes, createDefaultNode(newId)],
          edges: [...state.edges, newEdge],
          selectedEdgeId: edgeId,
          selectedNodeId: null,
          auswertungFrageId: state.auswertungOffen ? frageId : state.auswertungFrageId,
          fokus: { id: edgeId, ziel: 'feld' },
          zeigeOption: edgeId,
          optionAngelegtVon: { edgeId, frageId },
        })),
      );
      set({ ansage: sage({ key: SCHRITT.optionAngelegt }) });
      return { edgeId, nodeId: newId };
    },

    // LB-22: Option, ihr Ziel und alles dahinter. LB-26 bis LB-28: sofort, danach die Meldung mit „Rückgängig“.
    deleteOption: (edgeId) => {
      const state = get();
      const edge = state.edges.find((e) => e.id === edgeId);
      if (!edge) return;
      const text = meldungOption(edge, state.nodes, state.edges);
      const weg = new Set<string>([edge.target, ...folgefragenIds(edge.target, state.edges)]);
      schritt(SCHRITT.optionGeloescht, () =>
        set({
          nodes: state.nodes.filter((n) => !weg.has(n.id)),
          edges: state.edges.filter((e) => e.id !== edgeId && !weg.has(e.source) && !weg.has(e.target)),
          selectedNodeId: state.selectedNodeId && weg.has(state.selectedNodeId) ? null : state.selectedNodeId,
          selectedEdgeId: null,
          auswertungFrageId:
            state.auswertungFrageId && weg.has(state.auswertungFrageId) ? null : state.auswertungFrageId,
        }),
      );
      zeigeMeldung(text, 'geloescht', { typ: 'frage', id: edge.source });
    },

    // LB-23, LB-24: Frage und alles dahinter. Die Option davor bleibt und bekommt wieder einen Platzhalter:
    // derselbe Knoten mit leerem Text und leerer Bemerkung, ohne Farbe. Die Wurzel lässt sich so nicht löschen.
    deleteQuestion: (nodeId) => {
      const state = get();
      if (nodeId === wurzelId(state.nodes, state.edges)) return;
      const frage = state.nodes.find((n) => n.id === nodeId);
      if (!frage) return;
      const text = meldungFrage(frage, state.nodes, state.edges);
      const eingang = state.edges.find((e) => e.target === nodeId);
      const dahinter = new Set<string>(folgefragenIds(nodeId, state.edges));
      schritt(SCHRITT.frageGeloescht, () =>
        set({
          nodes: state.nodes
            .filter((n) => !dahinter.has(n.id))
            .map((n) => {
              if (n.id !== nodeId) return n;
              // eslint-disable-next-line @typescript-eslint/no-unused-vars
              const { colorIndex, ...rest } = n.data;
              return { ...n, data: { ...rest, question: '', remark: '' } };
            }),
          edges: state.edges.filter((e) => e.source !== nodeId && !dahinter.has(e.source) && !dahinter.has(e.target)),
          selectedNodeId: null,
          selectedEdgeId: null,
          auswertungFrageId:
            state.auswertungFrageId && (dahinter.has(state.auswertungFrageId) || state.auswertungFrageId === nodeId)
              ? null
              : state.auswertungFrageId,
        }),
      );
      zeigeMeldung(text, 'geloescht', eingang ? { typ: 'option', id: eingang.id } : null);
    },

    // LB-35, LB-50: Farbe ändern (die Frage und alles dahinter zusammen) ist ein Schritt
    faerbe: (nodeId, index) => {
      schritt(SCHRITT.farbeGeaendert, () =>
        set((state) => ({ nodes: faerbeMitFolgefragen(state.nodes, state.edges, nodeId, index) })),
      );
    },

    // Roh, ohne Schritt: React Flow und das automatische Anordnen schreiben hier hinein (LB-36, L2)
    setNodes: (nodes) => set({ nodes }),

    updateEdge: (id, data, art) => {
      mitArt(art ?? textArtEdge(data), id, () =>
        set((state) => ({
          edges: state.edges.map((edge) =>
            edge.id === id
              ? { ...edge, data: { ...edge.data!, ...data } }
              : edge
          ),
        })),
      );
    },

    setEdges: (edges) => set({ edges }),

    // AW-10: Solange die Auswertung offen ist, wertet ein Klick auf eine Frage diese aus,
    // ein Klick auf einen Weg die Frage, von der er ausgeht.
    // LB-21: Ein Klick auf „+ Folgefrage“ ändert die ausgewertete Frage nicht (ein Platzhalter ist noch keine Frage).
    // Wer die Auswahl wechselt, hat das Feld verlassen: die Eingabe ist ein abgeschlossener Schritt.
    selectNode: (id) =>
      set((state) => {
        const node = id ? state.nodes.find((n) => n.id === id) : undefined;
        const platzhalter = !!node && istPlatzhalter(node, state.nodes, state.edges);
        return {
          selectedNodeId: id,
          selectedEdgeId: null,
          auswertungFrageId:
            state.auswertungOffen && id && !platzhalter ? id : state.auswertungFrageId,
          verlauf: schliesse(state.verlauf),
        };
      }),

    selectEdge: (id) =>
      set((state) => {
        const edge = id ? state.edges.find((e) => e.id === id) : undefined;
        return {
          selectedEdgeId: id,
          selectedNodeId: null,
          auswertungFrageId:
            state.auswertungOffen && edge ? edge.source : state.auswertungFrageId,
          verlauf: schliesse(state.verlauf),
        };
      }),

    clearSelection: () =>
      set((state) => ({ selectedNodeId: null, selectedEdgeId: null, verlauf: schliesse(state.verlauf) })),

    // AW-6, AW-9: Öffnen hebt die Auswahl auf und wählt die Frage nach fester Reihenfolge
    oeffneAuswertung: () =>
      set((state) => ({
        auswertungOffen: true,
        reiter: 'auswertung',
        auswertungFrageId: startFrageId({
          nodes: state.nodes,
          edges: state.edges,
          selectedNodeId: state.selectedNodeId,
          selectedEdgeId: state.selectedEdgeId,
          letzteFrageId: state.auswertungFrageId,
        }),
        selectedNodeId: null,
        selectedEdgeId: null,
      })),

    schliesseAuswertung: () => set({ auswertungOffen: false, reiter: 'baum' }),

    setAuswertungFrage: (id) => set({ auswertungFrageId: id }),

    // AW-45: Sobald „Auswertung“ einmal gewählt wurde, gilt die Auswertung als offen.
    waehleReiter: (reiter) => {
      if (reiter === 'auswertung' && !get().auswertungOffen) get().oeffneAuswertung();
      // LB-78: Das Blatt gibt es nur im Reiter „Baum“; wer zur Auswertung wechselt, schließt es
      else set(reiter === 'auswertung' ? { reiter, selectedNodeId: null, selectedEdgeId: null } : { reiter });
    },

    passeReiterAn: () =>
      set((state) => ({ reiter: state.auswertungOffen ? 'auswertung' : 'baum' })),

    // Roh: setzt zurück, ohne Schritt und ohne Meldung (Grundzustand, Tests). „Neu“ in der Kopfleiste ist `neuBeginnen`.
    newTree: () => {
      const rootId = createId();
      set({
        // SP-27: neue Vorgabe in der gerade aktiven Sprache
        title: tr('kopf.titel.vorgabe'),
        nodes: [createDefaultNode(rootId)],
        edges: [],
        selectedNodeId: null,
        selectedEdgeId: null,
        auswertungFrageId: null,
        viewMode: 'normal',
        einpassen: get().einpassen + 1,
        fokus: null,
        zeigeOption: null,
        optionAngelegtVon: null,
      });
    },

    // LB-46 (F2 = A): „Neu“ fragt nicht, sondern beginnt sofort neu, ist ein Schritt und zeigt die Meldung mit „Rückgängig“
    neuBeginnen: () => {
      // S3-1, R15-K5: Auf einem leeren neuen Baum ändert „Neu“ nichts: kein Schritt, keine Meldung
      const jetzt = get();
      if (TITEL_VORGABEN.includes(jetzt.title) && jetzt.nodes.length === 1 && jetzt.edges.length === 0) {
        const { question, remark, colorIndex } = jetzt.nodes[0].data;
        if (question === '' && remark === '' && colorIndex === undefined) return;
      }
      const ansichtWechselt = get().viewMode !== 'normal';
      const epoche = get().verlauf.epoche;
      const davor = stand();
      get().newTree();
      const danach = stand();
      set((state) => {
        const gebucht = buche(state.verlauf, SCHRITT.neuBegonnen, davor, danach, epoche);
        return { verlauf: ansichtWechselt ? neueAnsicht(gebucht) : gebucht };
      });
      zeigeMeldung({ key: 'meldung.neu' }, 'neu', null);
    },

    // Roh: setzt den Stand aus einer Datei oder der Browser-Sicherung ein, ohne Schritt (Wiederherstellen beim Start)
    loadTree: (file) => {
      set({
        title: file.title,
        nodes: file.nodes,
        edges: migrateEdges(file.edges),
        selectedNodeId: null,
        selectedEdgeId: null,
        auswertungFrageId: null,
        einpassen: get().einpassen + 1,
        fokus: null,
        zeigeOption: null,
        optionAngelegtVon: null,
      });
    },

    // LB-35, LB-47: Datei laden ist ein Schritt und lässt sich zurücknehmen; keine Meldung, keine Rückfrage
    ladeDatei: (file) => {
      schritt(SCHRITT.dateiGeladen, () => get().loadTree(file));
    },

    // LB-64: Der Text wird zur Wurzelfrage; lautet der Titel noch „Neue Entscheidung“, wird er durch den
    // Fragetext ersetzt. Danach liegt der Fokus auf „+ Option hinzufügen“ der Wurzel, der Baum wird eingepasst (L4).
    // Beides zusammen ist ein Schritt („Frage angelegt“).
    legeFrageAn: (text) => {
      const frage = text.trim();
      const state = get();
      const rootId = wurzelId(state.nodes, state.edges);
      if (frage === '' || !rootId) return false;
      schritt(SCHRITT.frageAngelegt, () =>
        set({
          nodes: state.nodes.map((n) => (n.id === rootId ? { ...n, data: { ...n.data, question: frage } } : n)),
          title: istTitelVorgabe(state.title) ? frage : state.title,
          fokus: { id: rootId, ziel: 'optionKnopf' },
          einpassen: state.einpassen + 1,
        }),
      );
      return true;
    },

    fordereFokus: (id, ziel = 'feld') => set({ fokus: { id, ziel } }),
    fokusErledigt: () => set({ fokus: null }),
    sichtErledigt: () => set({ zeigeOption: null }),

    // LB-38 bis LB-40: stellt den Stand vor dem neuesten Schritt her; ein offenes Feld gilt vorher als abgeschlossen
    rueckgaengig: () => {
      if (get().zieht) return false; // R15-M1
      const umkehr = verlaufRueckgaengig(get().verlauf);
      if (!umkehr) return false;
      set({ verlauf: umkehr.verlauf });
      zeigeStand(umkehr.stand, umkehr.neuAnordnen);
      set({ ansage: sage({ key: 'ansage.rueckgaengig', werte: { step: { key: umkehr.name } } }) });
      return true;
    },

    wiederholen: () => {
      if (get().zieht) return false; // R15-M1
      const umkehr = verlaufWiederhole(get().verlauf);
      if (!umkehr) return false;
      set({ verlauf: umkehr.verlauf });
      zeigeStand(umkehr.stand, umkehr.neuAnordnen);
      set({ ansage: sage({ key: 'ansage.wiederholen', werte: { step: { key: umkehr.name } } }) });
      return true;
    },

    // Das Feld hat den Fokus verloren: die Eingabe ist ein abgeschlossener Schritt
    schliesseTextschritt: () => set((state) => ({ verlauf: schliesse(state.verlauf) })),

    // LB-35: Ein Ziehen (Frage oder Beschriftung) ist ein Schritt, vom Drücken bis zum Loslassen.
    // R15-M1: Solange gezogen wird, sind Rückgängig und Wiederholen gesperrt; ein offenes Textfeld ist vorher abgeschlossen.
    beginneZiehen: () => {
      set((state) => ({ verlauf: schliesse(state.verlauf), zieht: true }));
      ziehDavor = stand();
    },

    // „davor“ ist immer der Stand vom Beginn des Ziehens. Hat sich der Baum seitdem auf anderem Weg geändert
    // (Eingabe, Löschen, …), wäre „Verschoben“ kein sauberer Schritt: er wird verworfen.
    beendeZiehen: () => {
      const davor = ziehDavor;
      ziehDavor = null;
      set({ zieht: false });
      if (!davor) return;
      const danach = stand();
      if (gleicherStand(davor, danach)) return;
      if (!gleicherStand(ohnePlaetze(davor), ohnePlaetze(danach))) return;
      set((state) => ({ verlauf: buche(state.verlauf, SCHRITT.verschoben, davor, danach), meldung: null }));
    },

    schliesseMeldung: () => set({ meldung: null }),

    // SP-37: nach dem Wechsel liest der Statusbereich „Language: English“ bzw. „Sprache: Deutsch“ vor; der Wechsel ist kein Schritt (SP-17)
    sageSprache: () => set({ ansage: sage({ key: 'sprache.ansage' }) }),

    leereVerlauf: () => {
      ziehDavor = null;
      set({ verlauf: leererVerlauf(), meldung: null, zieht: false });
    },

    toFileSchema: () => {
      const state = get();
      return {
        version: 1,
        title: state.title,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        nodes: state.nodes,
        edges: state.edges,
      };
    },
  };
});
