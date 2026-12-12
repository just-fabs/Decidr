import { useEffect, useRef } from 'react';
import { Redo2, Undo2 } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { fokussiere } from '@/utils/fokus';
import { istMac } from '@/utils/tasten';

/**
 * LB-43, LB-44, LB-54, LB-88: „Rückgängig“ und „Wiederholen“ in der Kopfleiste. Am Rechner Symbol und Text,
 * am Handy nur das Symbol (44 × 44 px). Ist der Verlauf in einer Richtung leer, ist der Knopf `disabled`
 * (Tab überspringt ihn); sonst nennt sein Name den Schritt. Während eines Ziehens sind beide gesperrt (R15-M1).
 * Wird der Knopf mit dem Fokus gesperrt, geht der Fokus auf den anderen, statt auf `body` zu fallen (R15-K6).
 */
export default function VerlaufKnoepfe() {
  const rueckgaengig = useDecisionStore((s) => s.rueckgaengig);
  const wiederholen = useDecisionStore((s) => s.wiederholen);
  const zurueckName = useDecisionStore((s) => s.verlauf.zurueck[s.verlauf.zurueck.length - 1]?.name ?? null);
  const vorName = useDecisionStore((s) => s.verlauf.vor[s.verlauf.vor.length - 1]?.name ?? null);
  const zieht = useDecisionStore((s) => s.zieht);
  const mac = istMac();

  return (
    <>
      {/* LB-43: Trennstrich vor den beiden Knöpfen (nur am Rechner) */}
      <div className="hidden h-5 w-px bg-neutral-700 md:block" aria-hidden="true" />
      <VerlaufKnopf
        label="Rückgängig"
        art="rueckgaengig"
        partner="wiederholen"
        gesperrt={zieht}
        schritt={zurueckName}
        kuerzel={mac ? '⌘Z' : 'Strg+Z'}
        icon={<Undo2 className="h-4 w-4" />}
        onClick={() => rueckgaengig()}
      />
      <VerlaufKnopf
        label="Wiederholen"
        art="wiederholen"
        partner="rueckgaengig"
        gesperrt={zieht}
        schritt={vorName}
        kuerzel={mac ? '⌘⇧Z' : 'Strg+Umschalt+Z'}
        icon={<Redo2 className="h-4 w-4" />}
        onClick={() => wiederholen()}
      />
    </>
  );
}

function VerlaufKnopf({
  label,
  art,
  partner,
  gesperrt,
  schritt,
  kuerzel,
  icon,
  onClick,
}: {
  label: string;
  art: 'rueckgaengig' | 'wiederholen';
  partner: 'rueckgaengig' | 'wiederholen';
  /** ein Ziehen läuft */
  gesperrt: boolean;
  schritt: string | null;
  kuerzel: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  const aktiv = schritt !== null && !gesperrt;
  const el = useRef<HTMLButtonElement>(null);
  const hatteFokus = useRef(false);

  // R15-K6: Der Knopf wird gesperrt, während er den Fokus hat (leerer Verlauf): der Fokus geht auf den anderen Knopf
  useEffect(() => {
    if (aktiv) return;
    if (hatteFokus.current || document.activeElement === el.current) {
      hatteFokus.current = false;
      if (!gesperrt) fokussiere(() => document.querySelector<HTMLElement>(`header button[data-verlauf="${partner}"]:not(:disabled)`));
    }
  }, [aktiv, gesperrt, partner]);

  return (
    <button
      ref={el}
      data-verlauf={art}
      onFocus={() => (hatteFokus.current = true)}
      onBlur={() => (hatteFokus.current = false)}
      type="button"
      onClick={() => {
        hatteFokus.current = true;
        onClick();
      }}
      disabled={!aktiv}
      title={aktiv ? `${label}: ${schritt} (${kuerzel})` : label}
      aria-label={aktiv ? `${label}: ${schritt}` : label}
      className="
        aw-fokus flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium
        md:h-8 md:w-auto md:px-2.5 min-[1440px]:px-3
        text-[#d4d4d4] hover:bg-neutral-700/50 hover:text-neutral-100
        disabled:cursor-default disabled:text-[#858585] disabled:hover:bg-transparent disabled:hover:text-[#858585]
      "
    >
      <span aria-hidden="true">{icon}</span>
      <span className="hidden min-[1440px]:inline">{label}</span>
    </button>
  );
}
