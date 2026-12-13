import { create } from 'zustand';
import { abonniereSprache } from '@/i18n';
import type { DecisionFileSchema, ViewMode } from '@/types';
import { useDecisionStore } from '@/store/useDecisionStore';
import { BSP, beispielZumLaden } from './beispiel';
import { merkeIntroGesehen } from './merker';
import { schliesse, type Verlauf } from '@/utils/verlauf';
import { SCHRITT_ANZAHL } from './schritte';

/**
 * Zustand von Rundgang und Hilfe (Spec Intro, L2). Nichts davon gehört in Datei oder Autosave (IN-8).
 * Der Baum selbst bleibt im `useDecisionStore`.
 */
export type Modus = 'erstlauf' | 'wiederholung';

interface RundgangStore {
  aktiv: boolean;
  /** 0-basiert */
  schritt: number;
  modus: Modus | null;
  /** IN-43: solange die Wiederholung läuft, wird `decidr_autosave` nicht beschrieben */
  autosaveAus: boolean;
  hilfeOffen: boolean;
  /** Kopie des eigenen Baums während der Wiederholung (nur im Speicher, IN-43) */
  kopie: DecisionFileSchema | null;
  /** Verlauf des eigenen Baums während der Wiederholung (nur im Speicher, IN-44); danach wieder eingesetzt */
  verlaufKopie: Verlauf | null;
  /** Darstellung und Auswertung von vor dem Rundgang (IN-13) */
  vorher: { viewMode: ViewMode; auswertungOffen: boolean } | null;

  /** IN-1/IN-2: Beispiel laden und Rundgang starten */
  starteErstlauf: () => void;
  /** IN-43: eigener Baum merken, Beispiel laden, Rundgang starten */
  starteWiederholung: () => void;
  weiter: () => void;
  zurueck: () => void;
  /** Beenden (Rundgang beenden, Überspringen, Esc, Fertig, Beispiel behalten) */
  beende: () => void;
  /** IN-19: Beispiel verwerfen, Erststart zeigen */
  eigeneEntscheidung: () => void;
  oeffneHilfe: () => void;
  schliesseHilfe: () => void;
}

const baum = () => useDecisionStore.getState();

/**
 * Stellt die App für Schritt `n` ein (IN-13, IN-14). Gleich für Vor und Zurück: der Zustand
 * ergibt sich aus der Nummer, nicht aus dem Weg dorthin.
 */
export function richteSchrittEin(n: number): void {
  const st = baum();
  const nr = n + 1;
  if (nr === 4) {
    st.schliesseAuswertung();
    st.selectEdge(BSP.optMeer);
  } else if (nr === 7) {
    st.clearSelection();
    if (!baum().auswertungOffen) baum().oeffneAuswertung();
    baum().setAuswertungFrage(BSP.wurzel);
  } else {
    st.clearSelection();
    if (baum().auswertungOffen) baum().schliesseAuswertung();
  }
}

function beginne(modus: Modus, extra: Partial<RundgangStore> = {}) {
  const st = baum();
  const vorher = { viewMode: st.viewMode, auswertungOffen: st.auswertungOffen };
  // IN-2, IN-44: Der Beispielbaum ist kein Schritt und hat keinen Verlauf. Der Verlauf ist während des Rundgangs leer,
  // damit weder „Rückgängig“ noch „Wiederholen“ etwas auf das Beispiel anwenden kann (Strg+Z, Knöpfe, Meldung).
  st.leereVerlauf();
  st.loadTree(beispielZumLaden());
  st.setViewMode('normal');
  st.leereVerlauf(); // setViewMode zählt die Darstellung hoch; der Rundgang beginnt mit leerem Verlauf
  richteSchrittEin(0);
  useRundgang.setState({
    aktiv: true,
    schritt: 0,
    modus,
    vorher,
    hilfeOffen: false,
    ...extra,
  });
}

function stelleDarstellungWieder(vorher: RundgangStore['vorher']) {
  if (!vorher) return;
  const st = baum();
  st.clearSelection();
  st.setViewMode(vorher.viewMode);
  if (vorher.auswertungOffen) {
    if (!baum().auswertungOffen) baum().oeffneAuswertung();
  } else if (baum().auswertungOffen) {
    baum().schliesseAuswertung();
  }
}

export const useRundgang = create<RundgangStore>((set, get) => ({
  aktiv: false,
  schritt: 0,
  modus: null,
  autosaveAus: false,
  hilfeOffen: false,
  kopie: null,
  verlaufKopie: null,
  vorher: null,

  starteErstlauf: () => beginne('erstlauf'),

  starteWiederholung: () => {
    // Idempotent: läuft schon ein Rundgang, bleibt der gemerkte eigene Baum unberührt
    if (get().aktiv || get().kopie) return;
    const kopie = structuredClone(baum().toFileSchema());
    // Autosave zuerst aussetzen, dann das Beispiel laden: der Autosave behält den eigenen Baum
    // IN-44: Der Verlauf des eigenen Baums wird mitgemerkt (offenes Textfeld vorher abgeschlossen) und am Ende wieder eingesetzt
    set({ autosaveAus: true, kopie, verlaufKopie: schliesse(baum().verlauf) });
    beginne('wiederholung');
  },

  weiter: () => {
    const { schritt } = get();
    if (schritt >= SCHRITT_ANZAHL - 1) return;
    richteSchrittEin(schritt + 1);
    set({ schritt: schritt + 1 });
  },

  zurueck: () => {
    const { schritt } = get();
    if (schritt <= 0) return;
    richteSchrittEin(schritt - 1);
    set({ schritt: schritt - 1 });
  },

  beende: () => {
    const { aktiv, modus, kopie, verlaufKopie, vorher } = get();
    if (!aktiv) return;
    // IN-43: eigener Baum zurück, bevor das Sichern wieder läuft (alles in einem Zug)
    const eigener = modus === 'wiederholung' && kopie;
    if (eigener) baum().loadTree(kopie);
    stelleDarstellungWieder(vorher);
    // IN-44: Der Verlauf des eigenen Baums ist derselbe wie vorher (erhalten, nicht leer); Rückgängig legt nie das Beispiel
    // über den eigenen Baum. Kein Schritt, keine Meldung. Im Erstlauf bleibt der Verlauf leer.
    if (eigener && verlaufKopie) useDecisionStore.setState({ verlauf: verlaufKopie, meldung: null, zieht: false });
    else baum().leereVerlauf();
    set({ aktiv: false, schritt: 0, modus: null, autosaveAus: false, kopie: null, verlaufKopie: null, vorher: null });
    merkeIntroGesehen();
  },

  eigeneEntscheidung: () => {
    const { aktiv, vorher } = get();
    if (!aktiv) return;
    stelleDarstellungWieder(vorher);
    baum().newTree();
    baum().leereVerlauf();
    set({ aktiv: false, schritt: 0, modus: null, autosaveAus: false, kopie: null, verlaufKopie: null, vorher: null });
    merkeIntroGesehen();
  },

  oeffneHilfe: () => set({ hilfeOffen: true }),
  schliesseHilfe: () => set({ hilfeOffen: false }),
}));

/**
 * SP-28a: Solange der Rundgang läuft, tauscht ein Sprachwechsel den Beispielbaum gegen die Fassung der neuen Sprache
 * (gleiche IDs, Gewichte und Lage), damit Karte und Baum dieselbe Sprache sprechen. Der Schritt bleibt (SP-19).
 * Währenddessen ist alles hinter der Karte gesperrt, es geht nichts verloren; der eigene Baum der Wiederholung liegt in `kopie`
 * und bleibt unberührt. Nach dem Ende ist der Baum Nutzerinhalt: Dann tut dieser Hörer nichts mehr (SP-26).
 */
abonniereSprache(() => {
  const { aktiv, schritt } = useRundgang.getState();
  if (!aktiv) return;
  baum().loadTree(beispielZumLaden());
  // Gleiche IDs: Die Canvas ordnet nur bei geänderter Gestalt neu an. Die Texte sind aber anders lang, also anstoßen (wie bei Rückgängig, LB-36).
  useDecisionStore.setState((s) => ({ neuAnordnen: s.neuAnordnen + 1 }));
  richteSchrittEin(schritt);
});
