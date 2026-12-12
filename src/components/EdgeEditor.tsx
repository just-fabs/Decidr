import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import type { ProConItem } from '@/types';
import { OHNE_ARGUMENTE, wertungZeile } from '@/utils/woerter';
import GewichtSchalter from './GewichtSchalter';

let itemCounter = 0;
function createItemId(): string {
  return `item_${Date.now()}_${++itemCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function EdgeEditor({ edgeId }: { edgeId: string }) {
  const nameId = useId();
  const begruendungId = useId();
  const edge = useDecisionStore((s) => s.edges.find((e) => e.id === edgeId));
  const updateEdge = useDecisionStore((s) => s.updateEdge);
  // LB-72: Ein neues Argument bekommt sofort den Fokus im Textfeld
  const [neuesArgumentId, setNeuesArgumentId] = useState<string | null>(null);

  if (!edge || !edge.data) return null;

  const { label, reasoning, pros, cons } = edge.data;

  const addItem = (art: 'pros' | 'cons') => {
    const item: ProConItem = { id: createItemId(), text: '', weight: 1 };
    setNeuesArgumentId(item.id);
    updateEdge(edgeId, art === 'pros' ? { pros: [...pros, item] } : { cons: [...cons, item] });
  };

  const updateItem = (art: 'pros' | 'cons', itemId: string, updates: Partial<ProConItem>) => {
    const liste = art === 'pros' ? pros : cons;
    updateEdge(edgeId, { [art]: liste.map((item) => (item.id === itemId ? { ...item, ...updates } : item)) });
  };

  const removeItem = (art: 'pros' | 'cons', itemId: string) => {
    const liste = art === 'pros' ? pros : cons;
    updateEdge(edgeId, { [art]: liste.filter((item) => item.id !== itemId) });
  };

  const zeile = wertungZeile(edge);

  // LB-69: Name der Option, Warum diese Option?, Dafür, Dagegen, Wertung dieser Option
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={nameId} className="lb-feldname">Name der Option</label>
        <input
          id={nameId}
          type="text"
          value={label}
          onChange={(e) => updateEdge(edgeId, { label: e.target.value })}
          className="field-input"
          placeholder="Wie heißt die Option?"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={begruendungId} className="lb-feldname">Warum diese Option?</label>
        <textarea
          id={begruendungId}
          value={reasoning}
          onChange={(e) => updateEdge(edgeId, { reasoning: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Kurz in eigenen Worten"
        />
      </div>

      <ArgumentGruppe
        titel="Dafür"
        knopf="Argument dafür"
        platzhalter="Was spricht dafür?"
        items={pros}
        neuId={neuesArgumentId}
        onAdd={() => addItem('pros')}
        onUpdate={(id, u) => updateItem('pros', id, u)}
        onRemove={(id) => removeItem('pros', id)}
      />

      <ArgumentGruppe
        titel="Dagegen"
        knopf="Argument dagegen"
        platzhalter="Was spricht dagegen?"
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
        <p className="text-sm text-aw-grau">{OHNE_ARGUMENTE}</p>
      )}
    </div>
  );
}

function ArgumentGruppe({
  titel,
  knopf,
  platzhalter,
  items,
  neuId,
  onAdd,
  onUpdate,
  onRemove,
}: {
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
  item,
  platzhalter,
  fokus,
  onUpdate,
  onRemove,
}: {
  item: ProConItem;
  platzhalter: string;
  fokus: boolean;
  onUpdate: (updates: Partial<ProConItem>) => void;
  onRemove: () => void;
}) {
  const entfernen = item.text.trim() === ''
    ? 'Argument ohne Text entfernen'
    : `Argument „${item.text.trim()}“ entfernen`;

  return (
    <div className="flex flex-wrap items-start gap-2">
      <input
        type="text"
        value={item.text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="field-input min-w-0 flex-1 basis-32"
        placeholder={platzhalter}
        aria-label={platzhalter}
        autoFocus={fokus}
      />
      <GewichtSchalter
        weight={item.weight}
        argumentText={item.text}
        onChange={(weight) => onUpdate({ weight })}
      />
      <button
        type="button"
        onClick={onRemove}
        aria-label={entfernen}
        title={entfernen}
        className="aw-fokus flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-aw-grau hover:bg-aw-gedrueckt hover:text-aw-text md:h-8 md:w-8"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
