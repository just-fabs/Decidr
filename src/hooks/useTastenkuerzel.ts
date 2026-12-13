import { useEffect } from 'react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { istPlatzhalter, wurzelId } from '@/utils/baum';
import { tasteVon } from '@/utils/tasten';
import { useRundgang } from '@/intro/useRundgang';

/**
 * Tastenkürzel der ganzen App (LB-32, LB-45):
 * Strg+Z / ⌘Z = Rückgängig, Strg+Umschalt+Z, Strg+Y / ⌘⇧Z = Wiederholen, überall, auch in Textfeldern (L3);
 * Entf und Rücktaste löschen die gewählte Frage bzw. Option auf demselben Weg wie die Löschknöpfe, nie in einem Textfeld.
 * Während einer laufenden Texteingabe mit Eingabehilfe (Tottasten, IME) fängt die App nichts ab: Das entscheidet jedes
 * Ereignis selbst (`isComposing`, `keyCode` 229), es gibt keinen Merker, der hängen bleiben kann (R15-K2).
 * Während eines Ziehens sind Rückgängig und Wiederholen gesperrt (R15-M1); Entf löscht dann auch nichts.
 */
export function useTastenkuerzel(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const taste = tasteVon(e);
      if (!taste) return;
      // Intro IN-15: Während Rundgang oder Hilfe tun diese Tasten nichts (der Baum darunter ist gesperrt); das Kürzel bleibt trotzdem bei der App
      const intro = useRundgang.getState();
      if (intro.aktiv || intro.hilfeOffen) {
        if (taste === 'rueckgaengig' || taste === 'wiederholen') e.preventDefault();
        return;
      }
      const st = useDecisionStore.getState();

      if (taste === 'rueckgaengig' || taste === 'wiederholen') {
        // R15-M1: Das Ziehen läuft noch, der Stand ist nicht abgeschlossen. Die Taste gehört trotzdem der App (kein Browser-Zurück).
        if (st.zieht) {
          e.preventDefault();
          return;
        }
      } else if (st.zieht) {
        return;
      }

      if (taste === 'rueckgaengig' || taste === 'wiederholen') {
        // Die App nimmt die Kürzel dem Browser ab, auch bei leerem Verlauf (dann geschieht nichts, LB-45)
        e.preventDefault();
        if (taste === 'rueckgaengig') st.rueckgaengig();
        else st.wiederholen();
        return;
      }

      // LB-32: Entf/Rücktaste; bei der Wurzel und bei „+ Folgefrage“ geschieht nichts
      if (st.selectedEdgeId && st.edges.some((x) => x.id === st.selectedEdgeId)) {
        e.preventDefault();
        st.deleteOption(st.selectedEdgeId);
        return;
      }
      const node = st.selectedNodeId ? st.nodes.find((n) => n.id === st.selectedNodeId) : undefined;
      if (node && node.id !== wurzelId(st.nodes, st.edges) && !istPlatzhalter(node, st.nodes, st.edges)) {
        e.preventDefault();
        st.deleteQuestion(node.id);
      }
    };

    // Sicherung: Endet ein Ziehen, ohne dass der Baum es meldet (Maus außerhalb losgelassen, Fenster verlassen,
    // Frage währenddessen verschwunden), bliebe Rückgängig sonst gesperrt. React Flow meldet das Ende im selben
    // Ereignis; erst danach (Zeitüberschreitung) räumen wir auf.
    let aufraeumen: ReturnType<typeof setTimeout> | undefined;
    const ziehenAbgebrochen = () => {
      clearTimeout(aufraeumen);
      aufraeumen = setTimeout(() => {
        if (useDecisionStore.getState().zieht) useDecisionStore.getState().beendeZiehen();
      }, 50);
    };
    const ereignisse = ['mouseup', 'pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const;

    document.addEventListener('keydown', onKeyDown);
    for (const name of ereignisse) window.addEventListener(name, ziehenAbgebrochen);
    window.addEventListener('blur', ziehenAbgebrochen);
    return () => {
      clearTimeout(aufraeumen);
      document.removeEventListener('keydown', onKeyDown);
      for (const name of ereignisse) window.removeEventListener(name, ziehenAbgebrochen);
      window.removeEventListener('blur', ziehenAbgebrochen);
    };
  }, []);
}
