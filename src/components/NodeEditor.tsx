import { useDecisionStore } from '@/store/useDecisionStore';
import { HelpCircle, MessageSquare, ThumbsUp, ThumbsDown } from 'lucide-react';

export default function NodeEditor({ nodeId }: { nodeId: string }) {
  const node = useDecisionStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNode = useDecisionStore((s) => s.updateNode);

  if (!node) return null;

  const { question, remark, pros, cons } = node.data;

  return (
    <div className="space-y-4">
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
        label="Pro"
        color="emerald"
      >
        <textarea
          value={pros}
          onChange={(e) => updateNode(nodeId, { pros: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Was spricht dafür?"
        />
      </FieldGroup>

      {/* Cons */}
      <FieldGroup
        icon={<ThumbsDown className="w-4 h-4 text-rose-400" />}
        label="Contra"
        color="rose"
      >
        <textarea
          value={cons}
          onChange={(e) => updateNode(nodeId, { cons: e.target.value })}
          className="field-textarea"
          rows={3}
          placeholder="Was spricht dagegen?"
        />
      </FieldGroup>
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
