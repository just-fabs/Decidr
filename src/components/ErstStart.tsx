import { useEffect, useId, useRef, useState } from 'react';
import { useDecisionStore } from '@/store/useDecisionStore';
import { loadFromFile } from '@/utils/fileIO';
import { useT } from '@/i18n';

/**
 * Erster Start (LB-62 bis LB-66): Besteht der Baum aus einer einzigen leeren Frage, zeigt die Baumfläche
 * statt des Baums das Feld „Worum geht es?“. Zoom-Knöpfe und Übersichtskarte gibt es hier nicht (LB-65).
 * `untenFrei`: Platz unten für die Meldung nach „Neu“ am Handy, damit sie Feld und Knopf nicht verdeckt (S3-2).
 */
export default function ErstStart({ untenFrei = 0 }: { untenFrei?: number }) {
  const t = useT();
  const feldId = useId();
  const fehlerId = useId();
  const legeFrageAn = useDecisionStore((s) => s.legeFrageAn);
  const ladeDatei = useDecisionStore((s) => s.ladeDatei);
  const feld = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fehler, setFehler] = useState(false);

  // LB-63: Beim Erststart liegt der Fokus im Feld
  useEffect(() => {
    feld.current?.focus({ preventScroll: true });
  }, []);

  // LB-64: Ist das Feld leer, geschieht nichts, und unter dem Feld steht ein Satz
  const anlegen = () => {
    if (!legeFrageAn(text)) {
      setFehler(true);
      feld.current?.focus({ preventScroll: true });
    }
  };

  const laden = async () => {
    const data = await loadFromFile();
    if (data) ladeDatei(data);
  };

  return (
    <div
      className="absolute inset-0 flex items-center justify-center overflow-y-auto px-4 py-6"
      style={untenFrei > 0 ? { paddingBottom: 24 + untenFrei } : undefined}
    >
      <form
        className="w-full max-w-[520px] text-left"
        onSubmit={(e) => {
          e.preventDefault();
          anlegen();
        }}
        noValidate
      >
        <h2 className="text-2xl font-bold leading-tight text-aw-text md:text-[28px]">
          <label htmlFor={feldId}>{t('erst.titel')}</label>
        </h2>
        <p className="mt-2 text-base text-aw-grau">
          {t('erst.text')}
        </p>
        <input
          id={feldId}
          ref={feld}
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (fehler) setFehler(false);
          }}
          placeholder={t('erst.platzhalter')}
          aria-describedby={fehler ? fehlerId : undefined}
          className="field-input mt-4 !h-11 !text-[15px] md:!text-sm"
        />
        {fehler && (
          <p id={fehlerId} className="mt-2 text-sm text-aw-text">
            {t('erst.fehler')}
          </p>
        )}
        <div className="mt-4 flex flex-col items-start gap-2 md:flex-row md:items-center md:gap-4">
          <button
            type="submit"
            className="aw-fokus h-11 rounded-md bg-[#e5e5e5] px-5 text-[15px] font-semibold text-[#121212] hover:bg-white"
          >
            {t('erst.anlegen')}
          </button>
          <button
            type="button"
            onClick={laden}
            className="aw-fokus min-h-11 rounded-md px-1 text-[15px] text-[#d4d4d4] underline underline-offset-2 hover:text-aw-text"
          >
            {t('erst.laden')}
          </button>
        </div>
      </form>
    </div>
  );
}
