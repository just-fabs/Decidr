import { useEffect } from 'react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { istPlatzhalter, wurzelId } from '@/utils/baum';
import { tasteVon } from '@/utils/tasten';

/**
 * Tastenkürzel der ganzen App (LB-32, LB-45):
 * Strg+Z / ⌘Z = Rückgängig, Strg+Umschalt+Z, Strg+Y / ⌘⇧Z = Wiederholen, überall, auch in Textfeldern (L3);
 * Entf und Rücktaste löschen die gewählte Frage bzw. Option auf demselben Weg wie die Löschknöpfe, nie in einem Textfeld.
 * Während einer laufenden Texteingabe mit Eingabehilfe (Tottasten, IME) fängt die App nichts ab.
 */
export function useTastenkuerzel(): void {
  useEffect(() => {
    let composing = false;
    const start = () => {
      composing = true;
    };
    const ende = () => {
      composing = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const taste = tasteVon(e, composing);
      if (!taste) return;
      const st = useDecisionStore.getState();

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

    document.addEventListener('compositionstart', start, true);
    document.addEventListener('compositionend', ende, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('compositionstart', start, true);
      document.removeEventListener('compositionend', ende, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
