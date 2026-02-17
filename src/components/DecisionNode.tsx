import { memo, useCallback } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Plus, MessageSquare, ThumbsUp, ThumbsDown, HelpCircle } from 'lucide-react';
import { type DecisionNodeData, NODE_COLORS, NODE_COLOR_COUNT } from '@/types';
import { useDecisionStore } from '@/store/useDecisionStore';

type DecisionNodeType = Node<DecisionNodeData, 'decision'>;

function DecisionNodeComponent({ id, data, selected }: NodeProps<DecisionNodeType>) {
  const viewMode = useDecisionStore((s) => s.viewMode);
  const selectNode = useDecisionStore((s) => s.selectNode);
  const addNode = useDecisionStore((s) => s.addNode);
  const updateNode = useDecisionStore((s) => s.updateNode);
  const edges = useDecisionStore((s) => s.edges);

  const isRoot = !edges.some((e) => e.target === id);

  const handleAddChild = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      addNode(id, 'Neue Alternative');
    },
    [id, addNode]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      selectNode(id);
    },
    [id, selectNode]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const currentIndex = (data.colorIndex ?? 0) % NODE_COLOR_COUNT;
      const nextIndex = (currentIndex + 1) % NODE_COLOR_COUNT;
      updateNode(id, { colorIndex: nextIndex });
    },
    [id, data.colorIndex, updateNode]
  );

  const colorIndex = (data.colorIndex ?? 0) % NODE_COLOR_COUNT;
  const colors = NODE_COLORS[colorIndex];

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={`
        group relative rounded-xl border shadow-lg transition-all duration-300 cursor-pointer
        ${selected
          ? 'border-sky-400 shadow-sky-400/20 ring-2 ring-sky-400/30'
          : `${colors.border} hover:border-slate-500 shadow-black/20`
        }
        ${viewMode === 'simple' ? 'min-w-[180px] max-w-[220px]' : 'min-w-[220px] max-w-[300px]'}
        ${colors.bg} backdrop-blur-sm
      `}
    >
      {/* Incoming handle (hidden for root) */}
      {!isRoot && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-3 !h-3 !bg-sky-400 !border-2 !border-slate-700"
        />
      )}

      {/* Header: Question */}
      <div className={`
        px-3 py-2 rounded-t-xl border-b border-slate-700/50
        ${isRoot ? colors.headerRoot : colors.headerChild}
      `}>
        <div className="flex items-start gap-2">
          <HelpCircle className="w-4 h-4 mt-0.5 shrink-0 text-sky-400" />
          <p className="text-sm font-semibold text-slate-100 leading-snug break-words">
            {data.question || 'Neue Frage'}
          </p>
        </div>
      </div>

      {/* Body: Details based on view mode */}
      {viewMode !== 'simple' && (
        <div className="px-3 py-2 space-y-1.5">
          {/* Remark - shown in normal + detailed */}
          {data.remark && (
            <DetailRow icon={<MessageSquare className="w-3.5 h-3.5 text-slate-400" />} text={data.remark} />
          )}

          {/* Pro/Contra - only in detailed mode */}
          {viewMode === 'detailed' && (
            <>
              {data.pros && (
                <DetailRow icon={<ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />} text={data.pros} color="emerald" />
              )}
              {data.cons && (
                <DetailRow icon={<ThumbsDown className="w-3.5 h-3.5 text-rose-400" />} text={data.cons} color="rose" />
              )}
            </>
          )}

          {/* Placeholder when no content */}
          {!data.remark && viewMode === 'normal' && (
            <p className="text-xs text-slate-500 italic">Klicken zum Bearbeiten</p>
          )}
          {!data.remark && !data.pros && !data.cons && viewMode === 'detailed' && (
            <p className="text-xs text-slate-500 italic">Klicken zum Bearbeiten</p>
          )}
        </div>
      )}

      {/* Add child button */}
      <button
        onClick={handleAddChild}
        className="
          absolute -right-3 top-1/2 -translate-y-1/2 z-10
          w-6 h-6 rounded-full
          bg-sky-500 hover:bg-sky-400 text-white
          flex items-center justify-center
          opacity-40 group-hover:opacity-100
          transition-all duration-200 hover:scale-110
          shadow-md shadow-sky-500/30
        "
        title="Kind-Knoten hinzufügen"
      >
        <Plus className="w-4 h-4" />
      </button>

      {/* Outgoing handle */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-sky-400 !border-2 !border-slate-700"
      />
    </div>
  );
}

function DetailRow({
  icon,
  text,
  color,
}: {
  icon: React.ReactNode;
  text: string;
  color?: 'emerald' | 'rose';
}) {
  const bgMap = {
    emerald: 'bg-emerald-500/10 border-emerald-500/20',
    rose: 'bg-rose-500/10 border-rose-500/20',
  };

  return (
    <div
      className={`flex items-start gap-1.5 text-xs rounded-md px-2 py-1 border ${
        color ? bgMap[color] : 'bg-slate-700/20 border-slate-700/30'
      }`}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="text-slate-300 break-words leading-relaxed">{text}</span>
    </div>
  );
}

export default memo(DecisionNodeComponent);
