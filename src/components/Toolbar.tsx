import { useCallback } from 'react';
import { Save, FolderOpen, FilePlus, GitBranch } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { saveToFile, loadFromFile } from '@/utils/fileIO';
import DetailSlider from './DetailSlider';

export default function Toolbar() {
  const title = useDecisionStore((s) => s.title);
  const setTitle = useDecisionStore((s) => s.setTitle);
  const newTree = useDecisionStore((s) => s.newTree);
  const loadTree = useDecisionStore((s) => s.loadTree);
  const toFileSchema = useDecisionStore((s) => s.toFileSchema);

  const handleSave = useCallback(async () => {
    const data = toFileSchema();
    await saveToFile(data);
  }, [toFileSchema]);

  const handleLoad = useCallback(async () => {
    const data = await loadFromFile();
    if (data) {
      loadTree(data);
    }
  }, [loadTree]);

  const handleNew = useCallback(() => {
    if (window.confirm('Aktuellen Baum verwerfen und neu beginnen?')) {
      newTree();
    }
  }, [newTree]);

  return (
    <header className="flex items-center gap-3 px-4 py-2.5 bg-slate-900/80 backdrop-blur-sm border-b border-slate-700/50 z-50">
      {/* Logo & Title */}
      <div className="flex items-center gap-2.5 mr-2">
        <div className="flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-sky-400" />
          <span className="text-sm font-bold text-sky-400 tracking-wide hidden sm:inline">
            Decidr
          </span>
        </div>
        <div className="h-5 w-px bg-slate-700 hidden sm:block" />
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="
            bg-transparent border-none outline-none
            text-sm font-medium text-slate-200
            placeholder-slate-500
            w-40 sm:w-64 lg:w-80
            focus:ring-1 focus:ring-sky-500/50 rounded px-1.5 py-0.5
            transition-all
          "
          placeholder="Titel der Entscheidung..."
        />
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Detail Slider */}
      <DetailSlider />

      {/* Separator */}
      <div className="h-5 w-px bg-slate-700" />

      {/* File actions */}
      <div className="flex items-center gap-1">
        <ToolbarButton onClick={handleNew} icon={<FilePlus className="w-4 h-4" />} label="Neu" />
        <ToolbarButton onClick={handleLoad} icon={<FolderOpen className="w-4 h-4" />} label="Laden" />
        <ToolbarButton onClick={handleSave} icon={<Save className="w-4 h-4" />} label="Speichern" primary />
      </div>
    </header>
  );
}

function ToolbarButton({
  onClick,
  icon,
  label,
  primary,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
        transition-all duration-200
        ${primary
          ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 border border-sky-500/30'
          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
        }
      `}
      title={label}
    >
      {icon}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
