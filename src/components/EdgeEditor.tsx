import { useDecisionStore } from '@/store/useDecisionStore';
import { ArrowRight, FileText } from 'lucide-react';

export default function EdgeEditor({ edgeId }: { edgeId: string }) {
  const edge = useDecisionStore((s) => s.edges.find((e) => e.id === edgeId));
  const updateEdge = useDecisionStore((s) => s.updateEdge);

  if (!edge || !edge.data) return null;

  const { label, reasoning } = edge.data;

  return (
    <div className="space-y-4">
      {/* Label */}
      <div className="space-y-1.5 border-l-2 border-l-sky-500/50 pl-3">
        <div className="flex items-center gap-1.5">
          <ArrowRight className="w-4 h-4 text-sky-400" />
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Entscheidung / Alternative
          </label>
        </div>
        <input
          type="text"
          value={label}
          onChange={(e) => updateEdge(edgeId, { label: e.target.value })}
          className="field-input"
          placeholder="Welche Entscheidung wurde getroffen?"
        />
      </div>

      {/* Reasoning */}
      <div className="space-y-1.5 border-l-2 border-l-amber-500/50 pl-3">
        <div className="flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-amber-400" />
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Begründung
          </label>
        </div>
        <textarea
          value={reasoning}
          onChange={(e) => updateEdge(edgeId, { reasoning: e.target.value })}
          className="field-textarea"
          rows={5}
          placeholder="Warum wurde dieser Weg gewählt?"
        />
      </div>
    </div>
  );
}
