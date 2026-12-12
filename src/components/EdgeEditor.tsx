import { useDecisionStore } from '@/store/useDecisionStore';
import { ArrowRight, FileText, ThumbsUp, ThumbsDown, Plus, X, Star } from 'lucide-react';
import type { ProConItem } from '@/types';
import { berechneWertung } from '@/utils/auswertung';

let itemCounter = 0;
function createItemId(): string {
  return `item_${Date.now()}_${++itemCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function EdgeEditor({ edgeId }: { edgeId: string }) {
  const edge = useDecisionStore((s) => s.edges.find((e) => e.id === edgeId));
  const updateEdge = useDecisionStore((s) => s.updateEdge);

  if (!edge || !edge.data) return null;

  const { label, reasoning, pros, cons } = edge.data;

  const addProItem = () => {
    updateEdge(edgeId, { pros: [...pros, { id: createItemId(), text: '', weight: 1 }] });
  };

  const updateProItem = (itemId: string, updates: Partial<ProConItem>) => {
    updateEdge(edgeId, {
      pros: pros.map((item) => item.id === itemId ? { ...item, ...updates } : item),
    });
  };

  const removeProItem = (itemId: string) => {
    updateEdge(edgeId, { pros: pros.filter((item) => item.id !== itemId) });
  };

  const addConItem = () => {
    updateEdge(edgeId, { cons: [...cons, { id: createItemId(), text: '', weight: 1 }] });
  };

  const updateConItem = (itemId: string, updates: Partial<ProConItem>) => {
    updateEdge(edgeId, {
      cons: cons.map((item) => item.id === itemId ? { ...item, ...updates } : item),
    });
  };

  const removeConItem = (itemId: string) => {
    updateEdge(edgeId, { cons: cons.filter((item) => item.id !== itemId) });
  };

  const { pro: proSum, con: conSum } = berechneWertung(pros, cons);

  return (
    <div className="space-y-4">
      {/* Label */}
      <FieldGroup
        icon={<ArrowRight className="w-4 h-4 text-neutral-300" />}
        label="Entscheidung / Alternative"
        borderColor="border-l-neutral-400/50"
      >
        <input
          type="text"
          value={label}
          onChange={(e) => updateEdge(edgeId, { label: e.target.value })}
          className="field-input"
          placeholder="Welche Entscheidung wurde getroffen?"
        />
      </FieldGroup>

      {/* Reasoning */}
      <FieldGroup
        icon={<FileText className="w-4 h-4 text-neutral-300" />}
        label="Begründung"
        borderColor="border-l-neutral-500/50"
      >
        <textarea
          value={reasoning}
          onChange={(e) => updateEdge(edgeId, { reasoning: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Warum wurde dieser Weg gewählt?"
        />
      </FieldGroup>

      {/* Pros */}
      <FieldGroup
        icon={<ThumbsUp className="w-4 h-4 text-neutral-300" />}
        label="Pro-Argumente"
        borderColor="border-l-neutral-500/50"
      >
        <div className="space-y-2">
          {pros.map((item) => (
            <ArgumentRow
              key={item.id}
              item={item}
              onUpdate={(updates) => updateProItem(item.id, updates)}
              onRemove={() => removeProItem(item.id)}
              variant="pro"
            />
          ))}
          <button
            onClick={addProItem}
            className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-neutral-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Argument hinzufügen
          </button>
          {pros.length > 0 && (
            <div className="text-xs text-right text-neutral-300 font-medium border-t border-neutral-700/50 pt-1">
              Summe: +{proSum}
            </div>
          )}
        </div>
      </FieldGroup>

      {/* Cons */}
      <FieldGroup
        icon={<ThumbsDown className="w-4 h-4 text-neutral-300" />}
        label="Contra-Argumente"
        borderColor="border-l-neutral-500/50"
      >
        <div className="space-y-2">
          {cons.map((item) => (
            <ArgumentRow
              key={item.id}
              item={item}
              onUpdate={(updates) => updateConItem(item.id, updates)}
              onRemove={() => removeConItem(item.id)}
              variant="contra"
            />
          ))}
          <button
            onClick={addConItem}
            className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-neutral-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Argument hinzufügen
          </button>
          {cons.length > 0 && (
            <div className="text-xs text-right text-neutral-300 font-medium border-t border-neutral-700/50 pt-1">
              Summe: -{conSum}
            </div>
          )}
        </div>
      </FieldGroup>

      {/* Total */}
      {(pros.length > 0 || cons.length > 0) && (
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-700/30 border border-neutral-600/30">
          <span className="text-xs font-medium text-neutral-400">Gesamtwertigkeit:</span>
          <span className={`text-sm font-bold ${
            proSum - conSum > 0 ? 'text-neutral-300' : proSum - conSum < 0 ? 'text-neutral-300' : 'text-neutral-400'
          }`}>
            {proSum - conSum > 0 ? '+' : ''}{proSum - conSum}
          </span>
        </div>
      )}
    </div>
  );
}

function ArgumentRow({
  item,
  onUpdate,
  onRemove,
  variant,
}: {
  item: ProConItem;
  onUpdate: (updates: Partial<ProConItem>) => void;
  onRemove: () => void;
  variant: 'pro' | 'contra';
}) {
  const starColor = variant === 'pro' ? 'text-neutral-300' : 'text-neutral-300';
  const starInactive = 'text-neutral-600';

  return (
    <div className="flex items-start gap-2">
      <input
        type="text"
        value={item.text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="field-input flex-1 text-xs"
        placeholder={variant === 'pro' ? 'Was spricht dafür?' : 'Was spricht dagegen?'}
      />
      <div className="flex items-center gap-0.5 mt-1 shrink-0">
        {[1, 2, 3].map((w) => (
          <button
            key={w}
            onClick={() => onUpdate({ weight: w })}
            className="p-0 transition-colors"
            title={`Gewichtung: ${w}`}
          >
            <Star
              className={`w-3.5 h-3.5 ${w <= item.weight ? starColor : starInactive}`}
              fill={w <= item.weight ? 'currentColor' : 'none'}
            />
          </button>
        ))}
      </div>
      <button
        onClick={onRemove}
        className="p-0.5 mt-0.5 text-neutral-500 hover:text-rose-400 transition-colors shrink-0"
        title="Entfernen"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function FieldGroup({
  icon,
  label,
  borderColor,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  borderColor: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 border-l-2 pl-3 ${borderColor}`}>
      <div className="flex items-center gap-1.5">
        {icon}
        <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
          {label}
        </label>
      </div>
      {children}
    </div>
  );
}
