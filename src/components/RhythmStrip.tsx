import { Play } from 'lucide-react';
import { getLocalizedSymbolCues, getTranslations } from '../i18n';
import type { AlphabetId, HintMode, SymbolDef, UiLanguage } from '../types/morse';

interface RhythmStripProps {
  uiLanguage: UiLanguage;
  alphabet: AlphabetId;
  symbol: SymbolDef;
  confidence: number;
  hintMode: HintMode;
  forceReveal: boolean;
  activeElementIndex: number | null;
  onRevealOnce?: () => void;
  onReplay?: () => void;
}

export function getEffectiveHintLevel(
  hintMode: HintMode,
  confidence: number,
  forceReveal: boolean,
): 'full' | 'fade' | 'none' {
  if (forceReveal || hintMode === 'always') return 'full';
  if (hintMode === 'hidden') return 'none';
  if (confidence < 0.35) return 'full';
  if (confidence < 0.65) return 'fade';
  return 'none';
}

export function RhythmStrip({
  uiLanguage,
  alphabet,
  symbol,
  confidence,
  hintMode,
  forceReveal,
  activeElementIndex,
  onRevealOnce,
  onReplay,
}: RhythmStripProps) {
  const t = getTranslations(uiLanguage);
  const cues = getLocalizedSymbolCues(symbol, uiLanguage, alphabet);
  const level = getEffectiveHintLevel(hintMode, confidence, forceReveal);

  if (level === 'none') {
    const pct = Math.round(confidence * 100);
    return (
      <div className="flex min-h-[60px] flex-wrap items-center justify-center gap-3 rounded-xl border border-dashed border-[#D8DCE3] bg-[#F8F9FA]/80 px-4 py-2.5 text-xs text-[#4B5563] dark:border-[#384764] dark:bg-[#0D1119] dark:text-[#CBD5E1]">
        <span>
          {hintMode === 'hidden'
            ? t.rhythmStrip.hintsHidden
            : confidence >= 0.8
              ? t.rhythmStrip.masteredAudioOnly(pct)
              : t.rhythmStrip.hintFreeZone(pct)}
        </span>
        {onRevealOnce && (
          <button
            type="button"
            onClick={onRevealOnce}
            className="rounded-lg border border-[#D8DCE3] bg-white px-2.5 py-1 font-medium text-[#1E232A] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3E4F70] dark:bg-[#1C2436] dark:text-[#FFFFFF] dark:hover:border-[#60A5FA]"
          >
            {t.rhythmStrip.showOnce}
          </button>
        )}
      </div>
    );
  }

  const isFade = level === 'fade';

  return (
    <div
      className={`flex min-h-[60px] flex-wrap items-center justify-center gap-3 rounded-xl border px-4 py-2.5 transition ${
        isFade
          ? 'border-[#E6E9EF] bg-[#F8F9FA] dark:border-[#2E3B54] dark:bg-[#111725]'
          : 'border-[#CFD9F7] bg-[#F2F5FF] dark:border-[#384E78] dark:bg-[#162139]'
      }`}
    >
      <span className="text-xs font-medium text-[#4B5563] dark:text-[#CBD5E1]">
        {isFade ? t.rhythmStrip.fadeLabel : t.rhythmStrip.fullLabel}
      </span>

      <div className="flex flex-wrap items-end justify-center gap-2.5">
        {[...symbol.code].map((el, idx) => {
          const isActive = activeElementIndex === idx;
          const isDash = el === '-';
          const syllable = cues.syllables[idx] ?? (isDash ? 'dah' : 'dit');
          return (
            <div key={idx} className="flex flex-col items-center gap-1">
              <div
                className={`h-3.5 rounded-full transition-all duration-100 ${
                  isDash ? 'w-11' : 'w-3.5'
                } ${
                  isActive
                    ? 'scale-110 bg-[#3B5BDB] shadow-[0_0_0_4px_rgba(59,91,219,0.22)] dark:bg-[#60A5FA] dark:shadow-[0_0_18px_rgba(96,165,250,0.75)]'
                    : isFade
                      ? 'bg-[#6B7280]/75 dark:bg-[#94A3B8]'
                      : 'bg-[#1E232A] dark:bg-[#F8FAFC]'
                }`}
              />
              {!isFade && (
                <span
                  className={`font-mono text-xs leading-none transition ${
                    isActive
                      ? 'font-bold text-[#3B5BDB] dark:text-[#93C5FD]'
                      : 'text-[#4B5563] dark:text-[#CBD5E1]'
                  }`}
                >
                  {syllable}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {onReplay && (
        <button
          type="button"
          onClick={onReplay}
          title={t.rhythmStrip.replayTitle}
          className="ml-1 flex items-center gap-1.5 rounded-lg border border-[#CFD7E6] bg-white px-2.5 py-1 text-xs font-medium text-[#1E232A] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#42557A] dark:bg-[#1E2942] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA] dark:hover:bg-[#263659]"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>{t.rhythmStrip.replay}</span>
        </button>
      )}
    </div>
  );
}
