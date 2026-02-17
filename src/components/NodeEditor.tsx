import { useDecisionStore } from '@/store/useDecisionStore';
import { HelpCircle, MessageSquare, ThumbsUp, ThumbsDown, Palette, Plus, X, Star } from 'lucide-react';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import type { ProConItem } from '@/types';

let itemCounter = 0;
function createItemId(): string {
  return `item_${Date.now()}_${++itemCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function NodeEditor({ nodeId }: { nodeId: string }) {
  const node = useDecisionStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNode = useDecisionStore((s) => s.updateNode);

  if (!node) return null;

  const { question, remark, pros, cons } = node.data;
  const colorIndex = (node.data.colorIndex ?? 0) % NODE_COLOR_COUNT;

  const addProItem = () => {
    updateNode(nodeId, { pros: [...pros, { id: createItemId(), text: '', weight: 1 }] });
  };

  const updateProItem = (itemId: string, updates: Partial<ProConItem>) => {
    updateNode(nodeId, {
      pros: pros.map((item) => item.id === itemId ? { ...item, ...updates } : item),
    });
  };

  const removeProItem = (itemId: string) => {
    updateNode(nodeId, { pros: pros.filter((item) => item.id !== itemId) });
  };

  const addConItem = () => {
    updateNode(nodeId, { cons: [...cons, { id: createItemId(), text: '', weight: 1 }] });
  };

  const updateConItem = (itemId: string, updates: Partial<ProConItem>) => {
    updateNode(nodeId, {
      cons: cons.map((item) => item.id === itemId ? { ...item, ...updates } : item),
    });
  };

  const removeConItem = (itemId: string) => {
    updateNode(nodeId, { cons: cons.filter((item) => item.id !== itemId) });
  };

  const proSum = pros.reduce((sum, item) => sum + item.weight, 0);
  const conSum = cons.reduce((sum, item) => sum + item.weight, 0);

  return (
    <div className="space-y-4">
      {/* Color Picker */}
      <ColorPicker
        value={colorIndex}
        onChange={(index) => updateNode(nodeId, { colorIndex: index })}
      />

      {/* Question */}
      <FieldGroup
        icon={<HelpCircle className="w-4 h-4 text-sky-400" />}
        label="Frage / Entscheidungspunkt"
      >
        <textarea
          value={question}
          onChange={(e) => updateNode(nodeId, { question: e.target.value })}
          className="field-textarea"
          rows={2}
          placeholder="Welche Frage steht hier im Raum?"
        />
      </FieldGroup>

      {/* Remark */}
      <FieldGroup
        icon={<MessageSquare className="w-4 h-4 text-slate-400" />}
        label="Bemerkung"
      >
        <textarea
          value={remark}
          onChange={(e) => updateNode(nodeId, { remark: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Zusätzliche Bemerkungen oder Kontext..."
        />
      </FieldGroup>

      {/* Pros */}
      <FieldGroup
        icon={<ThumbsUp className="w-4 h-4 text-emerald-400" />}
        label="Pro-Argumente"
        color="emerald"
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
            className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Argument hinzufügen
          </button>
          {pros.length > 0 && (
            <div className="text-xs text-right text-emerald-400 font-medium border-t border-slate-700/50 pt-1">
              Summe: +{proSum}
            </div>
          )}
        </div>
      </FieldGroup>

      {/* Cons */}
      <FieldGroup
        icon={<ThumbsDown className="w-4 h-4 text-rose-400" />}
        label="Contra-Argumente"
        color="rose"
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
            className="flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Argument hinzufügen
          </button>
          {cons.length > 0 && (
            <div className="text-xs text-right text-rose-400 font-medium border-t border-slate-700/50 pt-1">
              Summe: -{conSum}
            </div>
          )}
        </div>
      </FieldGroup>

      {/* Total */}
      {(pros.length > 0 || cons.length > 0) && (
        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-700/30 border border-slate-600/30">
          <span className="text-xs font-medium text-slate-400">Gesamtwertigkeit:</span>
          <span className={`text-sm font-bold ${
            proSum - conSum > 0 ? 'text-emerald-400' : proSum - conSum < 0 ? 'text-rose-400' : 'text-slate-400'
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
  const starColor = variant === 'pro' ? 'text-emerald-400' : 'text-rose-400';
  const starInactive = 'text-slate-600';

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
        className="p-0.5 mt-0.5 text-slate-500 hover:text-rose-400 transition-colors shrink-0"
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
  color,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  color?: 'emerald' | 'rose';
  children: React.ReactNode;
}) {
  const borderColors = {
    emerald: 'border-l-emerald-500/50',
    rose: 'border-l-rose-500/50',
  };

  return (
    <div className={`space-y-1.5 border-l-2 pl-3 ${color ? borderColors[color] : 'border-l-slate-600/50'}`}>
      <div className="flex items-center gap-1.5">
        {icon}
        <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
          {label}
        </label>
      </div>
      {children}
    </div>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (index: number) => void;
}) {
  return (
    <div className="space-y-1.5 border-l-2 border-l-slate-600/50 pl-3">
      <div className="flex items-center gap-1.5">
        <Palette className="w-4 h-4 text-slate-400" />
        <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
          Farbe
        </label>
      </div>
      <div className="flex items-center gap-2">
        {NODE_COLORS.map((color, index) => (
          <button
            key={index}
            onClick={() => onChange(index)}
            className={`
              w-7 h-7 rounded-full transition-all duration-200
              ${color.swatch}
              ${value === index
                ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-900 scale-110'
                : 'hover:scale-110 opacity-70 hover:opacity-100'
              }
            `}
            title={color.name}
          />
        ))}
      </div>
    </div>
  );
}
