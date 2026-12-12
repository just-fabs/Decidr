import { useId } from 'react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import { faerbeMitFolgefragen } from '@/utils/woerter';

export default function NodeEditor({ nodeId }: { nodeId: string }) {
  const frageId = useId();
  const bemerkungId = useId();
  const node = useDecisionStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNode = useDecisionStore((s) => s.updateNode);
  const setNodes = useDecisionStore((s) => s.setNodes);

  if (!node) return null;

  const { question, remark } = node.data;
  const colorIndex = (node.data.colorIndex ?? 0) % NODE_COLOR_COUNT;

  // LB-50: Ein Klick färbt die Frage und alle Fragen dahinter
  const faerbe = (index: number) => {
    const { nodes, edges } = useDecisionStore.getState();
    setNodes(faerbeMitFolgefragen(nodes, edges, nodeId, index));
  };

  // LB-69: Frage, Bemerkung, Farbe
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={frageId} className="lb-feldname">Frage</label>
        <textarea
          id={frageId}
          value={question}
          onChange={(e) => updateNode(nodeId, { question: e.target.value })}
          className="field-textarea"
          rows={2}
          placeholder="Wie lautet die Frage?"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={bemerkungId} className="lb-feldname">Bemerkung</label>
        <textarea
          id={bemerkungId}
          value={remark}
          onChange={(e) => updateNode(nodeId, { remark: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Was man dazu wissen sollte"
        />
      </div>

      <ColorPicker value={colorIndex} onChange={faerbe} />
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
  const titelId = useId();
  return (
    <div role="group" aria-labelledby={titelId} className="space-y-1.5">
      <span id={titelId} className="lb-feldname">Farbe</span>
      <p className="text-xs text-aw-grau">Gilt für diese Frage und alles dahinter.</p>
      <div className="flex items-center gap-3 py-1">
        {NODE_COLORS.map((color, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onChange(index)}
            aria-label={color.name}
            aria-pressed={value === index}
            title={color.name}
            className={`
              aw-fokus h-7 w-7 rounded-full
              ${color.swatch}
              ${value === index
                ? 'ring-2 ring-aw-text ring-offset-2 ring-offset-aw-flaeche'
                : 'hover:opacity-80'
              }
            `}
          />
        ))}
      </div>
    </div>
  );
}
