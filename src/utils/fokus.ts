/**
 * Fokus setzen, auch wenn das Ziel noch nicht sichtbar ist: React Flow zeigt eine neue Frage erst,
 * wenn es sie gemessen hat (bis dahin `visibility: hidden`). Darum bis zu `versuche` Bildwechsel lang probieren.
 */
export function fokussiere(holeElement: () => HTMLElement | null | undefined, versuche = 30): void {
  const los = (rest: number) => {
    const el = holeElement();
    if (el) {
      el.focus({ preventScroll: true });
      if (document.activeElement === el) return;
    }
    if (rest > 0) requestAnimationFrame(() => los(rest - 1));
  };
  los(versuche);
}
