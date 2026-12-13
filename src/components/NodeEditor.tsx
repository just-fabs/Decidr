import { useEffect, useId, useRef } from 'react';
import { Plus } from 'lucide-react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { NODE_COLORS, farbIndexVon } from '@/types';
import { wurzelId } from '@/utils/auswertung';
import { NEUE_FRAGE_ALT, istPlatzhalter } from '@/utils/baum';
import { useT } from '@/i18n';

// E11: Die Startfrage hat keine eigene Farbwahl, sie übernimmt die Farbe einer gefärbten Frage (`farbe.hinweis.erste`, `farbe.hinweis`)

export default function NodeEditor({ nodeId }: { nodeId: string }) {
  const t = useT();
  const frageId = useId();
  const bemerkungId = useId();
  const node = useDecisionStore((s) => s.nodes.find((n) => n.id === nodeId));
  const updateNode = useDecisionStore((s) => s.updateNode);
  const istWurzel = useDecisionStore((s) => wurzelId(s.nodes, s.edges) === nodeId);
  const faerbeNode = useDecisionStore((s) => s.faerbe);
  const schliesseTextschritt = useDecisionStore((s) => s.schliesseTextschritt);
  const addOption = useDecisionStore((s) => s.addOption);
  const fokusErledigt = useDecisionStore((s) => s.fokusErledigt);
  const wartetAufFokus = useDecisionStore((s) => s.fokus?.id === nodeId && s.fokus.ziel === 'feld');
  const platzhalter = useDecisionStore((s) => {
    const n = s.nodes.find((x) => x.id === nodeId);
    return n ? istPlatzhalter(n, s.nodes, s.edges) : false;
  });
  const frageRef = useRef<HTMLTextAreaElement>(null);

  // LB-13, LB-82: Der Cursor steht im Feld „Frage“
  useEffect(() => {
    if (!wartetAufFokus) return;
    frageRef.current?.focus({ preventScroll: true });
    fokusErledigt();
  }, [wartetAufFokus, fokusErledigt]);

  if (!node) return null;

  const { remark } = node.data;
  // LB-15: Ein Platzhalter mit dem alten Text „Neue Frage“ zeigt das Feld leer; gespeichert bleibt der Text,
  // bis man etwas eingibt, die erste Eingabe ersetzt ihn ganz.
  const question = platzhalter && node.data.question === NEUE_FRAGE_ALT ? '' : node.data.question;
  const colorIndex = farbIndexVon(node.data.colorIndex);

  // LB-50, LB-35: Ein Klick färbt die Frage und alle Fragen dahinter; das ist ein Schritt
  const faerbe = (index: number) => faerbeNode(nodeId, index);

  // LB-69: Frage, Bemerkung, Farbe
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={frageId} className="lb-feldname">{t('frage.feld')}</label>
        <textarea
          id={frageId}
          ref={frageRef}
          value={question}
          onChange={(e) => updateNode(nodeId, { question: e.target.value })}
          onBlur={schliesseTextschritt}
          className="field-textarea"
          rows={2}
          placeholder={t('frage.platzhalter')}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={bemerkungId} className="lb-feldname">{t('frage.bemerkung')}</label>
        <textarea
          id={bemerkungId}
          value={remark}
          onChange={(e) => updateNode(nodeId, { remark: e.target.value })}
          onBlur={schliesseTextschritt}
          className="field-textarea"
          rows={3}
          placeholder={t('frage.bemerkung.platzhalter')}
        />
      </div>

      {istWurzel ? (
        <div className="space-y-1.5">
          <span className="lb-feldname">{t('farbe.feld')}</span>
          <p className="text-xs text-aw-grau">{t('farbe.hinweis.erste')}</p>
        </div>
      ) : (
        <ColorPicker value={colorIndex} onChange={faerbe} />
      )}

      {/* LB-6: derselbe Knopf wie an der Frage im Baum, aber unabhängig vom Zoom */}
      <button
        type="button"
        onClick={() => addOption(nodeId)}
        className="aw-fokus flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md border border-lb-rahmen px-3 text-[13px] font-semibold text-aw-text hover:bg-aw-gedrueckt max-md:min-h-11"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t('baum.option.neu')}
      </button>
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
  const t = useT();
  const titelId = useId();
  return (
    <div role="group" aria-labelledby={titelId} className="space-y-1.5">
      <span id={titelId} className="lb-feldname">{t('farbe.feld')}</span>
      <p className="text-xs text-aw-grau">{t('farbe.hinweis')}</p>
      <div className="flex items-center gap-2 py-1 md:gap-3">
        {NODE_COLORS.map((color, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onChange(index)}
            aria-label={t(color.schluessel)}
            aria-pressed={value === index}
            title={t(color.schluessel)}
            className={`
              aw-fokus h-11 w-11 rounded-full md:h-7 md:w-7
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
