import { useCallback, useMemo, type KeyboardEvent } from 'react';
import { useReactFlow } from '@xyflow/react';
import { X } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { useSprache, useT } from '@/i18n';
import {
  auswerten,
  formatWertung,
  fragenListe,
  frageText,
  leertextText,
  wirksameFrageId,
  zahl,
  type Option,
} from '@/utils/auswertung';

export const KNOPF_ID = 'auswertung-knopf';
export const TITEL_ID = 'auswertung-titel';

/** Wirksame (ausgewertete) Frage und ihre Auswertung aus dem Store. */
function useAuswertung() {
  const nodes = useDecisionStore((s) => s.nodes);
  const edges = useDecisionStore((s) => s.edges);
  const gemerkt = useDecisionStore((s) => s.auswertungFrageId);
  const frageId = wirksameFrageId(nodes, edges, gemerkt);
  // Die Sätze und Ersatznamen entstehen in der aktiven Sprache; nach einem Wechsel neu zusammensetzen
  const sprache = useSprache();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ergebnis = useMemo(() => auswerten(frageId, edges), [frageId, edges, sprache]);
  return { nodes, edges, frageId, ergebnis };
}

/** AW-3, AW-5, AW-51, AW-52: Leiste rechts (Rechner ab 768 px). */
export function AuswertungLeiste({ inert }: { inert: boolean }) {
  const t = useT();
  const schliesse = useDecisionStore((s) => s.schliesseAuswertung);

  const schliesseMitFokus = useCallback(() => {
    schliesse();
    // AW-51: Fokus zurück auf den Knopf „Auswertung“
    requestAnimationFrame(() => document.getElementById(KNOPF_ID)?.focus());
  }, [schliesse]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      schliesseMitFokus();
    }
  };

  return (
    <aside
      id="auswertung"
      data-intro="auswertung"
      aria-labelledby={TITEL_ID}
      onKeyDown={onKeyDown}
      inert={inert}
      className="flex min-h-0 w-80 shrink-0 flex-col border-l border-aw-linie bg-aw-flaeche text-aw-text lg:w-96"
    >
      <div className="flex items-center justify-between border-b border-aw-linie py-1 pl-4 pr-1">
        <h2
          id={TITEL_ID}
          tabIndex={-1}
          className="text-lg font-bold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5f5f5]"
        >
          {t('aw.titel')}
        </h2>
        <button
          type="button"
          onClick={schliesseMitFokus}
          aria-label={t('aw.schliessen')}
          className="aw-fokus flex h-11 w-11 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <AuswertungInhalt handy={false} />
      </div>
    </aside>
  );
}

/** AW-42, AW-56: Reiterleiste am Handy. */
export function Reiterleiste() {
  const t = useT();
  const reiter = useDecisionStore((s) => s.reiter);
  const waehleReiter = useDecisionStore((s) => s.waehleReiter);

  const eintraege = [
    { id: 'baum', label: t('reiter.baum'), panel: 'baum-flaeche' },
    { id: 'auswertung', label: t('reiter.auswertung'), panel: 'auswertung' },
  ] as const;

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = reiter === 'baum' ? 'auswertung' : 'baum';
    waehleReiter(next);
    requestAnimationFrame(() => document.getElementById(`reiter-${next}`)?.focus());
  };

  return (
    <div
      role="tablist"
      aria-label={t('reiter.name')}
      onKeyDown={onKeyDown}
      className="mx-4 mt-2 flex gap-1 rounded-lg bg-aw-feld p-1"
    >
      {eintraege.map((e) => {
        const gewaehlt = reiter === e.id;
        return (
          <button
            key={e.id}
            type="button"
            role="tab"
            id={`reiter-${e.id}`}
            aria-selected={gewaehlt}
            aria-controls={e.panel}
            tabIndex={gewaehlt ? 0 : -1}
            onClick={() => waehleReiter(e.id)}
            className={`aw-fokus h-11 flex-1 rounded-md text-sm ${
              gewaehlt ? 'bg-aw-reiter font-semibold text-aw-text' : 'text-aw-grau'
            }`}
          >
            {e.label}
          </button>
        );
      })}
    </div>
  );
}

/** AW-11 bis AW-34: Inhalt, am Rechner in der Leiste, am Handy im Reiter. */
export function AuswertungInhalt({ handy }: { handy: boolean }) {
  const t = useT();
  const { nodes, edges, frageId, ergebnis } = useAuswertung();
  const setAuswertungFrage = useDecisionStore((s) => s.setAuswertungFrage);
  const waehleReiter = useDecisionStore((s) => s.waehleReiter);
  const { setCenter, getInternalNode } = useReactFlow();

  const fragen = useMemo(() => fragenListe(nodes, edges, frageId), [nodes, edges, frageId]);

  // AW-46 / L4: auf die Mitte der Beschriftung des markierten Wegs zentrieren (inkl. labelOffsetX/Y),
  // ohne markierten Weg auf die ausgewertete Frage. Zoom 0,8.
  const imBaumZeigen = useCallback(() => {
    if (handy) waehleReiter('baum');
    const kante = edges.find((e) => e.id === ergebnis.vorneEdgeId);
    const mitte = (id: string) => {
      const n = getInternalNode(id);
      if (!n) return null;
      const w = n.measured.width ?? n.width ?? 0;
      const h = n.measured.height ?? n.height ?? 0;
      const p = n.internals.positionAbsolute;
      return { links: p.x, rechts: p.x + w, y: p.y + h / 2, mx: p.x + w / 2 };
    };
    let ziel: { x: number; y: number } | null = null;
    if (kante) {
      const a = mitte(kante.source);
      const b = mitte(kante.target);
      if (a && b) {
        // Wie in DecisionEdge: Mitte zwischen rechtem Rand der Frage und linkem Rand der Folgefrage + Versatz
        ziel = {
          x: (a.rechts + b.links) / 2 + (kante.data?.labelOffsetX ?? 0),
          y: (a.y + b.y) / 2 + (kante.data?.labelOffsetY ?? 0),
        };
      }
    }
    if (!ziel && frageId) {
      const f = mitte(frageId);
      if (f) ziel = { x: f.mx, y: f.y };
    }
    if (ziel) setCenter(ziel.x, ziel.y, { zoom: 0.8, duration: 250 });
  }, [handy, waehleReiter, edges, ergebnis.vorneEdgeId, getInternalNode, frageId, setCenter]);

  return (
    <div className="flex flex-col gap-4">
      {/* AW-11: natives Auswahlfeld */}
      <div>
        <label htmlFor="auswertung-frage" className="mb-1 block text-xs font-semibold text-aw-grau">
          {t('aw.frage')}
        </label>
        <select
          id="auswertung-frage"
          value={frageId ?? ''}
          onChange={(e) => setAuswertungFrage(e.target.value)}
          className={`aw-fokus w-full rounded-md border border-aw-rahmen bg-aw-feld px-2 text-sm text-aw-text ${
            handy ? 'h-11' : 'h-9'
          }`}
        >
          {fragen.map((f) => (
            <option key={f.id} value={f.id}>
              {frageText(f)}
            </option>
          ))}
        </select>
      </div>

      {/* AW-53: Satz und zweite Zeile bzw. Leertext werden vorgelesen */}
      <div aria-live="polite" className="flex flex-col gap-2">
        {ergebnis.satz ? (
          <>
            <p className="break-words text-xl font-bold leading-snug text-aw-text">{ergebnis.satz.kopf}</p>
            <p className="text-sm text-aw-grau">{ergebnis.satz.zusatz}</p>
          </>
        ) : (
          ergebnis.leertext && (
            <p className="text-base text-aw-text">{leertextText(ergebnis.leertext)}</p>
          )
        )}
      </div>

      {ergebnis.optionen.length > 0 && (
        <ol aria-label={t('aw.liste')} className="m-0 list-none p-0">
          {ergebnis.optionen.map((o) => (
            <OptionZeile key={o.edgeId} option={o} />
          ))}
        </ol>
      )}

      {/* AW-33 */}
      <button
        type="button"
        onClick={imBaumZeigen}
        className={`aw-fokus w-full rounded-md border border-aw-rahmen text-sm text-aw-text hover:bg-aw-gedrueckt ${
          handy ? 'h-11' : 'h-9'
        }`}
      >
        {t('aw.zeigen')}
      </button>

      {/* AW-34 */}
      <p className="rounded-md bg-aw-feld p-3 text-[13px] leading-snug text-aw-grau">
        {t('aw.rechnung')}
      </p>
    </div>
  );
}

/** AW-21, AW-22, AW-23, AW-30, AW-31, AW-32, AW-54 */
function OptionZeile({ option: o }: { option: Option }) {
  const t = useT();
  return (
    <li className="border-b border-aw-linie py-3 first:pt-0 last:border-b-0">
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1 break-words text-sm font-semibold text-aw-text">{o.name}</span>
        {o.bewertet ? (
          <span className="flex shrink-0 items-center gap-2">
            {o.marke === 'vorne' && (
              <span className="rounded-full bg-aw-vorne px-2 py-0.5 text-[11px] font-bold text-white">{t('aw.marke.vorne')}</span>
            )}
            {o.marke === 'gleichstand' && (
              <span className="rounded-full bg-aw-gedrueckt px-2 py-0.5 text-[11px] font-bold text-aw-text">
                {t('aw.marke.gleich')}
              </span>
            )}
            <span
              className={`text-lg font-bold tabular-nums ${
                o.marke === 'vorne' ? 'text-aw-wertung' : 'text-aw-text'
              }`}
            >
              <span className="sr-only">{t('aw.wertung.vorlesen')} </span>
              {formatWertung(o.wertung)}
            </span>
          </span>
        ) : null}
      </div>
      {o.bewertet ? (
        <>
          {/* AW-54: Balken sind aria-hidden, die Legende ist die Textalternative */}
          <div aria-hidden="true" className="relative mt-2 h-2 rounded-sm bg-aw-spur">
            <div
              className="absolute right-1/2 top-0 h-full bg-aw-dagegen"
              style={{ width: `${o.conProzent}%` }}
            />
            <div
              className="absolute left-1/2 top-0 h-full bg-aw-orange"
              style={{ width: `${o.proProzent}%` }}
            />
            <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-aw-grau" />
          </div>
          <div className="mt-1 flex justify-between whitespace-nowrap text-xs tabular-nums text-aw-grau">
            <span>{t('aw.dagegen', { against: zahl(o.con) })}</span>
            <span>{t('aw.dafuer', { for: zahl(o.pro) })}</span>
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-aw-blass">{t('aw.offen')}</p>
      )}
    </li>
  );
}
