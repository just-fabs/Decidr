import { useEffect, useId, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { ProConItem } from '@/types';
import { istPlatzhalter } from '@/utils/baum';
import { frageText } from '@/utils/auswertung';
import { ohneArgumenteText, wertungZeile } from '@/utils/woerter';
import { useT, type TFunktion } from '@/i18n';
import { SCHRITT } from '@/utils/verlauf';
import GewichtSchalter from './GewichtSchalter';

let itemCounter = 0;
function createItemId(): string {
  return `item_${Date.now()}_${++itemCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function EdgeEditor({ edgeId }: { edgeId: string }) {
  const t = useT();
  const nameId = useId();
  const begruendungId = useId();
  const edge = useDecisionStore((s) => s.edges.find((e) => e.id === edgeId));
  const updateEdge = useDecisionStore((s) => s.updateEdge);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const fordereFokus = useDecisionStore((s) => s.fordereFokus);
  const clearSelection = useDecisionStore((s) => s.clearSelection);
  const schliesseTextschritt = useDecisionStore((s) => s.schliesseTextschritt);
  const fokusErledigt = useDecisionStore((s) => s.fokusErledigt);
  const wartetAufFokus = useDecisionStore((s) => s.fokus?.id === edgeId && s.fokus.ziel === 'feld');
  const ziel = useDecisionStore((s) => {
    const e = s.edges.find((x) => x.id === edgeId);
    return e ? s.nodes.find((n) => n.id === e.target) : undefined;
  });
  const zielIstPlatzhalter = useDecisionStore((s) => {
    const e = s.edges.find((x) => x.id === edgeId);
    const z = e ? s.nodes.find((n) => n.id === e.target) : undefined;
    return z ? istPlatzhalter(z, s.nodes, s.edges) : false;
  });
  const nameRef = useRef<HTMLInputElement>(null);

  // LB-4, LB-82: Der Cursor steht im Feld „Name der Option“
  useEffect(() => {
    if (!wartetAufFokus) return;
    nameRef.current?.focus({ preventScroll: true });
    fokusErledigt();
  }, [wartetAufFokus, fokusErledigt]);

  // LB-72: Ein neues Argument bekommt sofort den Fokus im Textfeld
  const [neuesArgumentId, setNeuesArgumentId] = useState<string | null>(null);

  if (!edge || !edge.data) return null;

  const { label, reasoning, pros, cons } = edge.data;

  const addItem = (art: 'pros' | 'cons') => {
    const item: ProConItem = { id: createItemId(), text: '', weight: 1 };
    setNeuesArgumentId(item.id);
    updateEdge(
      edgeId,
      art === 'pros' ? { pros: [...pros, item] } : { cons: [...cons, item] },
      { name: SCHRITT.argumentAngelegt },
    );
  };

  // LB-35: Ein Schritt je Textfeld (Text eines Arguments) bzw. ein Schritt je Klick (Gewicht)
  const updateItem = (art: 'pros' | 'cons', itemId: string, updates: Partial<ProConItem>) => {
    const liste = art === 'pros' ? pros : cons;
    updateEdge(
      edgeId,
      { [art]: liste.map((item) => (item.id === itemId ? { ...item, ...updates } : item)) },
      'text' in updates
        ? { name: SCHRITT.argumentGeaendert, feld: `${art}:${itemId}` }
        : { name: SCHRITT.gewichtGeaendert },
    );
  };

  const removeItem = (art: 'pros' | 'cons', itemId: string) => {
    const liste = art === 'pros' ? pros : cons;
    updateEdge(edgeId, { [art]: liste.filter((item) => item.id !== itemId) }, { name: SCHRITT.argumentEntfernt });
  };

  const zeile = wertungZeile(edge);

  // LB-69: Name der Option, Warum diese Option?, Dafür, Dagegen, Wertung dieser Option, Folgefrage (dann „Option löschen“ in SidePanel)
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={nameId} className="lb-feldname">{t('option.name')}</label>
        <input
          id={nameId}
          ref={nameRef}
          type="text"
          value={label}
          onChange={(e) => updateEdge(edgeId, { label: e.target.value })}
          onBlur={schliesseTextschritt}
          // LB-7: Enter schließt die Leiste und setzt den Fokus auf „+ Option hinzufügen“ derselben Frage
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            fordereFokus(edge.source, 'optionKnopf');
            clearSelection();
          }}
          className="field-input"
          placeholder={t('option.name.platzhalter')}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={begruendungId} className="lb-feldname">{t('option.begruendung')}</label>
        <textarea
          id={begruendungId}
          value={reasoning}
          onChange={(e) => updateEdge(edgeId, { reasoning: e.target.value })}
          onBlur={schliesseTextschritt}
          className="field-textarea"
          rows={3}
          placeholder={t('option.begruendung.platzhalter')}
        />
      </div>

      {/* Intro-Rundgang Schritt 4: Dafür bis Wertung dieser Option */}
      <div data-intro="argumente" className="space-y-4">
        <ArgumentGruppe
          t={t}
          titel={t('option.dafuer')}
          knopf={t('option.dafuer.neu')}
          platzhalter={t('option.dafuer.platzhalter')}
          items={pros}
          neuId={neuesArgumentId}
          onAdd={() => addItem('pros')}
          onUpdate={(id, u) => updateItem('pros', id, u)}
          onRemove={(id) => removeItem('pros', id)}
        />

        <ArgumentGruppe
          t={t}
          titel={t('option.dagegen')}
          knopf={t('option.dagegen.neu')}
          platzhalter={t('option.dagegen.platzhalter')}
          items={cons}
          neuId={neuesArgumentId}
          onAdd={() => addItem('cons')}
          onUpdate={(id, u) => updateItem('cons', id, u)}
          onRemove={(id) => removeItem('cons', id)}
        />

        {/* LB-34c: ersetzt „Summe: …“ und „Gesamtwertigkeit“ */}
        {zeile ? (
          <p className="rounded-md border border-neutral-700/50 bg-aw-feld px-3 py-2 text-sm text-aw-text">
            <span className="font-bold">{zeile.haupt}</span>{' '}
            <span className="text-xs text-aw-grau">{zeile.neben}</span>
          </p>
        ) : (
          <p className="text-sm text-aw-grau">{ohneArgumenteText()}</p>
        )}
      </div>

      {/* LB-16: Folgefrage */}
      {ziel && (
        <div className="space-y-1.5">
          <span className="lb-feldname">{t('option.folgefrage')}</span>
          {zielIstPlatzhalter ? (
            <button
              type="button"
              onClick={() => {
                selectNode(ziel.id);
                fordereFokus(ziel.id);
              }}
              className="aw-fokus flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-dashed py-0 border-lb-rahmen px-3 text-[13px] font-semibold text-aw-text hover:bg-aw-gedrueckt max-md:min-h-11"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t('option.folgefrage.neu')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => selectNode(ziel.id)}
              className="aw-fokus flex min-h-9 w-full items-center rounded-md border border-lb-rahmen bg-aw-feld px-3 py-1.5 text-left text-[13px] font-semibold text-aw-text hover:bg-aw-gedrueckt max-md:min-h-11"
            >
              <span className="break-words">{t('option.folgefrage.zu', { text: frageText(ziel) })}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ArgumentGruppe({
  t,
  titel,
  knopf,
  platzhalter,
  items,
  neuId,
  onAdd,
  onUpdate,
  onRemove,
}: {
  t: TFunktion;
  titel: string;
  knopf: string;
  platzhalter: string;
  items: ProConItem[];
  neuId: string | null;
  onAdd: () => void;
  onUpdate: (id: string, updates: Partial<ProConItem>) => void;
  onRemove: (id: string) => void;
}) {
  const titelId = useId();
  return (
    <div role="group" aria-labelledby={titelId} className="space-y-2">
      <span id={titelId} className="lb-feldname">{titel}</span>
      {items.map((item) => (
        <ArgumentRow
          t={t}
          key={item.id}
          item={item}
          platzhalter={platzhalter}
          fokus={item.id === neuId}
          onUpdate={(u) => onUpdate(item.id, u)}
          onRemove={() => onRemove(item.id)}
        />
      ))}
      <button
        type="button"
        onClick={onAdd}
        className="aw-fokus flex min-h-11 items-center gap-1.5 rounded-md px-1 text-[13px] font-semibold text-neutral-300 hover:text-aw-text md:min-h-8"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {knopf}
      </button>
    </div>
  );
}

function ArgumentRow({
  t,
  item,
  platzhalter,
  fokus,
  onUpdate,
  onRemove,
}: {
  t: TFunktion;
  item: ProConItem;
  platzhalter: string;
  fokus: boolean;
  onUpdate: (updates: Partial<ProConItem>) => void;
  onRemove: () => void;
}) {
  const entfernen = item.text.trim() === ''
    ? t('argument.entfernen.ohne')
    : t('argument.entfernen', { text: item.text.trim() });
  const schliesseTextschritt = useDecisionStore((s) => s.schliesseTextschritt);

  return (
    <div className="flex flex-wrap items-start gap-2">
      <input
        type="text"
        value={item.text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        onBlur={schliesseTextschritt}
        className="field-input min-w-0 flex-1 basis-32"
        placeholder={platzhalter}
        aria-label={platzhalter}
        autoFocus={fokus}
      />
      <div className="w-full max-md:order-3 md:w-auto">
        <GewichtSchalter
          weight={item.weight}
          argumentText={item.text}
          onChange={(weight) => onUpdate({ weight })}
        />
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={entfernen}
        title={entfernen}
        className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text max-md:order-2 md:h-8 md:w-8"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
