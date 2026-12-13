import { setSprache, useSprache, useT, type Sprache } from '@/i18n';
import { useDecisionStore } from '@/store/useDecisionStore';

/**
 * SP-1 bis SP-12, SP-35 bis SP-38: der eine Sprachumschalter, ein Knopf „EN DE“ mit hervorgehobener aktiver Sprache.
 * Ein Klick wechselt sofort, ohne Neuladen und ohne Rückfrage; der Fokus bleibt auf dem Knopf (er wird beim Wechsel nicht neu
 * eingesetzt). Die Kürzel sind `aria-hidden`; der Name nennt beide Sprachen und das Ziel. Kein `aria-pressed` (kein Ein/Aus).
 * `hoch`: Der Knopf liegt über der Abdunklung von Rundgang und Hilfe (SP-33, `z-[110]` über `z-[100]`); die Kopfleiste selbst
 * bildet dafür keinen eigenen Stapel.
 */
export default function SpracheKnopf({ hoch = true }: { hoch?: boolean }) {
  const t = useT();
  const sprache = useSprache();
  const sageSprache = useDecisionStore((s) => s.sageSprache);
  const ziel: Sprache = sprache === 'en' ? 'de' : 'en';

  return (
    <button
      type="button"
      data-sprache={sprache}
      onClick={() => {
        setSprache(ziel);
        sageSprache();
      }}
      title={t('sprache.titel')}
      aria-label={t('sprache.name')}
      className={`aw-fokus relative flex h-11 w-14 shrink-0 items-center justify-center gap-0 rounded-md bg-aw-feld p-1 text-sm hover:bg-aw-gedrueckt active:bg-aw-reiter md:h-8 md:text-[13px] ${
        hoch ? 'z-[110]' : ''
      }`}
    >
      <Kuerzel code="en" aktiv={sprache === 'en'} />
      <Kuerzel code="de" aktiv={sprache === 'de'} />
    </button>
  );
}

function Kuerzel({ code, aktiv }: { code: Sprache; aktiv: boolean }) {
  const t = useT();
  return (
    <span
      aria-hidden="true"
      className={`flex h-[30px] w-6 items-center justify-center rounded-[4px] md:h-[22px] ${
        aktiv ? 'border border-[#d4d4d4] bg-aw-reiter font-bold text-aw-text' : 'text-aw-grau'
      }`}
    >
      {t(code === 'en' ? 'sprache.kuerzel.en' : 'sprache.kuerzel.de')}
    </span>
  );
}
