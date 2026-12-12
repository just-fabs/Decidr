import { useDecisionStore } from '@/store/useDecisionStore';
import { HelpCircle, MessageSquare, Palette } from 'lucide-react';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';

export default function NodeEditor({ nodeId }: { nodeId: string }) {
  const node = useDecisionStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNode = useDecisionStore((s) => s.updateNode);

  if (!node) return null;

  const { question, remark } = node.data;
  const colorIndex = (node.data.colorIndex ?? 0) % NODE_COLOR_COUNT;

  return (
    <div className="space-y-4">
      {/* Color Picker */}
      <ColorPicker
        value={colorIndex}
        onChange={(index) => updateNode(nodeId, { colorIndex: index })}
      />

      {/* Question */}
      <FieldGroup
        icon={<HelpCircle className="w-4 h-4 text-neutral-300" />}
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
        icon={<MessageSquare className="w-4 h-4 text-neutral-400" />}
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
    </div>
  );
}

function FieldGroup({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5 border-l-2 pl-3 border-l-neutral-600/50">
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

function ColorPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (index: number) => void;
}) {
  return (
    <div className="space-y-1.5 border-l-2 border-l-neutral-600/50 pl-3">
      <div className="flex items-center gap-1.5">
        <Palette className="w-4 h-4 text-neutral-400" />
        <label className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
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
                ? 'ring-2 ring-neutral-300 ring-offset-2 ring-offset-neutral-900 scale-110'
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
