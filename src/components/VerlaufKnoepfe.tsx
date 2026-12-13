import { useEffect, useRef } from 'react';
import { Redo2, Undo2 } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { fokussiere } from '@/utils/fokus';
import { istMac, kuerzelRueckgaengig } from '@/utils/tasten';
import { useT, type TFunktion } from '@/i18n';
import type { SchrittName } from '@/utils/verlauf';

/**
 * LB-43, LB-44, LB-54, LB-88: „Rückgängig“ und „Wiederholen“ in der Kopfleiste. Text je Breite nach SP-5a (Breiten-Tabelle):
 * ab 1440 px und in der zweizeiligen Kopfleiste (768 bis 1279 px), sonst nur das Symbol (am Handy 44 × 44 px). Ist der Verlauf in einer Richtung leer, ist der Knopf `disabled`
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
  const t = useT();

  return (
    <>
      {/* LB-43: Trennstrich vor den beiden Knöpfen (nur in einer Zeile, ab 1280 px) */}
      <div className="hidden h-5 w-px shrink-0 bg-neutral-700 min-[1280px]:block" aria-hidden="true" />
      <VerlaufKnopf
        t={t}
        label={t('kopf.rueckgaengig')}
        art="rueckgaengig"
        partner="wiederholen"
        gesperrt={zieht}
        schritt={zurueckName}
        kuerzel={kuerzelRueckgaengig(t)}
        icon={<Undo2 className="h-4 w-4" />}
        onClick={() => rueckgaengig()}
      />
      <VerlaufKnopf
        t={t}
        label={t('kopf.wiederholen')}
        art="wiederholen"
        partner="rueckgaengig"
        gesperrt={zieht}
        schritt={vorName}
        kuerzel={mac ? '⌘⇧Z' : t('taste.wiederholen')}
        icon={<Redo2 className="h-4 w-4" />}
        onClick={() => wiederholen()}
      />
    </>
  );
}

function VerlaufKnopf({
  t,
  label,
  art,
  partner,
  gesperrt,
  schritt,
  kuerzel,
  icon,
  onClick,
}: {
  t: TFunktion;
  label: string;
  art: 'rueckgaengig' | 'wiederholen';
  partner: 'rueckgaengig' | 'wiederholen';
  /** ein Ziehen läuft */
  gesperrt: boolean;
  /** Schlüssel des Schrittnamens (SP-41): der Text entsteht hier in der aktiven Sprache */
  schritt: SchrittName | null;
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
      title={aktiv && schritt ? t('kopf.verlauf.titel', { label, step: { key: schritt }, shortcut: kuerzel }) : label}
      aria-label={aktiv && schritt ? t('kopf.verlauf.name', { label, step: { key: schritt } }) : label}
      className="
        aw-fokus flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-lg text-xs font-medium
        md:h-8 md:w-auto min-[768px]:px-3 min-[1280px]:px-2.5 min-[1440px]:px-3
        text-[#d4d4d4] hover:bg-neutral-700/50 hover:text-neutral-100
        disabled:cursor-default disabled:text-[#858585] disabled:hover:bg-transparent disabled:hover:text-[#858585]
      "
    >
      <span aria-hidden="true">{icon}</span>
      <span className="hidden min-[768px]:inline min-[1280px]:hidden min-[1440px]:inline">{label}</span>
    </button>
  );
}
