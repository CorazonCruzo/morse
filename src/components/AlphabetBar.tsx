import { useState } from 'react';
import { Lock, Play, Target, Unlock, X } from 'lucide-react';
import { formatCodePretty, getSymbolMap, getSymbolsForAlphabet } from '../data/alphabets';
import {
  CONFIDENCE_UNLOCK_THRESHOLD,
  estimateUnlockHorizon,
  getConfidenceZone,
} from '../engine/adaptive';
import { morseAudio } from '../engine/audio';
import { getLocalizedSymbolCues, getTranslations } from '../i18n';
import type { AlphabetId, ProgressProfile, SymbolDef, UserSettings } from '../types/morse';

interface AlphabetBarProps {
  profile: ProgressProfile;
  settings: UserSettings;
  focusChar: string;
  recentDeltas?: Record<string, number>;
  onSetFocus: (char: string) => void;
  onUnlockUpTo: (char: string) => void;
}

export function AlphabetBar({
  profile,
  settings,
  focusChar,
  recentDeltas,
  onSetFocus,
  onUnlockUpTo,
}: AlphabetBarProps) {
  const [selectedChar, setSelectedChar] = useState<string | null>(null);
  const [activeElemIdx, setActiveElemIdx] = useState<number | null>(null);

  const t = getTranslations(settings.uiLanguage);
  const catalog = getSymbolsForAlphabet(settings.alphabet, settings.includeDigits);
  const letters = catalog.filter((s) => s.category === 'letter');
  const digits = catalog.filter((s) => s.category === 'digit');
  const symbolMap = getSymbolMap(settings.alphabet, true);

  const selectedSymbol: SymbolDef | null = selectedChar ? symbolMap[selectedChar] ?? null : null;
  const selectedCues = selectedSymbol
    ? getLocalizedSymbolCues(selectedSymbol, settings.uiLanguage, settings.alphabet)
    : null;
  const selectedStats = selectedChar ? profile.symbols[selectedChar] : undefined;

  const unlockedCount = catalog.filter((s) => profile.symbols[s.char]?.unlocked).length;
  const masteredCount = catalog.filter(
    (s) =>
      profile.symbols[s.char]?.unlocked &&
      (profile.symbols[s.char]?.confidence ?? 0) >= CONFIDENCE_UNLOCK_THRESHOLD,
  ).length;
  const horizon = estimateUnlockHorizon(profile, settings.alphabet, settings.includeDigits);

  function playPreview(sym: SymbolDef) {
    setActiveElemIdx(0);
    morseAudio.playCodes(
      [sym.code],
      {
        wpm: settings.wpm,
        toneHz: settings.toneHz,
        soundEnabled: settings.soundEnabled,
      },
      {
        onSegmentStart: (seg) => setActiveElemIdx(seg.elementIndex),
        onComplete: () => setActiveElemIdx(null),
      },
    );
  }

  function renderTile(sym: SymbolDef) {
    const st = profile.symbols[sym.char];
    const unlocked = Boolean(st?.unlocked);
    const conf = st?.confidence ?? 0;
    const zone = getConfidenceZone(conf);
    const isFocus = sym.char === focusChar;
    const isSelected = sym.char === selectedChar;
    const delta = recentDeltas?.[sym.char] ?? 0;

    let barColor = 'bg-[#CBD5E1] dark:bg-[#475569]';
    let tileStyle =
      'border-[#E2E6EE] bg-[#F3F4F6] text-[#6B7280] dark:border-[#2E3A52] dark:bg-[#192131] dark:text-[#94A3B8]';

    if (unlocked) {
      if (zone === 'mastered') {
        barColor = 'bg-[#2B8A3E] dark:bg-[#34D399]';
        tileStyle =
          'border-[#B2F2BB] bg-[#EBFBEE] text-[#1E232A] dark:border-[#22C55E]/75 dark:bg-[#0D2B1E] dark:text-[#ECFDF5]';
      } else if (zone === 'learning') {
        barColor = 'bg-[#E67700] dark:bg-[#FBBF24]';
        tileStyle =
          'border-[#FDE3BE] bg-[#FFF9ED] text-[#1E232A] dark:border-[#F59E0B]/75 dark:bg-[#2D1F0A] dark:text-[#FEF3C7]';
      } else {
        barColor = 'bg-[#E03131] dark:bg-[#FB7185]';
        tileStyle =
          'border-[#FAD2D2] bg-[#FFF5F5] text-[#1E232A] dark:border-[#FB7185]/75 dark:bg-[#33131E] dark:text-[#FFE4E6]';
      }
    }

    return (
      <button
        key={sym.char}
        type="button"
        onClick={() => setSelectedChar((prev) => (prev === sym.char ? null : sym.char))}
        title={`${sym.display} · ${formatCodePretty(sym.code)}${unlocked ? ` · ${Math.round(conf * 100)}%` : ` · ${t.alphabetBar.tileLocked}`}`}
        className={`relative flex h-9 w-8 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition hover:-translate-y-0.5 ${tileStyle} ${
          isFocus
            ? 'ring-2 ring-[#3B5BDB] ring-offset-1 dark:ring-[#60A5FA] dark:ring-offset-[#151B28]'
            : ''
        } ${isSelected ? 'border-[#1E232A] dark:border-[#FFFFFF]' : ''}`}
      >
        {delta >= 0.03 && (
          <span className="pointer-events-none absolute -right-1 -top-1.5 rounded bg-[#2B8A3E] px-1 text-[9px] font-bold leading-tight text-white shadow-sm dark:bg-[#34D399] dark:text-[#042013]">
            +{Math.round(delta * 100)}
          </span>
        )}
        <span>{sym.display}</span>
        <span className="mt-0.5 h-1 w-5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
          <span
            className={`block h-full rounded-full transition-all ${barColor}`}
            style={{ width: unlocked ? `${Math.max(12, Math.round(conf * 100))}%` : '0%' }}
          />
        </span>
      </button>
    );
  }

  function getConfusionPartners(char: string, al: AlphabetId): { char: string; score: number }[] {
    void al;
    const row = profile.confusions[char] ?? {};
    return Object.entries(row)
      .filter(([, score]) => score >= 0.35)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([c, score]) => ({ char: c, score }));
  }

  return (
    <section className="rounded-2xl border border-[#E6E9EF] bg-white p-3.5 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#5A6270] dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
            {t.alphabetBar.title}
          </span>
          <span>·</span>
          <span className="tabular-nums">{t.alphabetBar.unlockedOf(unlockedCount, catalog.length)}</span>
          <span>·</span>
          <span className="tabular-nums">
            {t.alphabetBar.mastered} <strong className="dark:text-[#FFFFFF]">{masteredCount}</strong>
          </span>

          {horizon.nextChar && (
            <div className="ml-1 flex items-center gap-2 rounded-lg bg-[#F4F6FD] px-2.5 py-0.5 text-[11px] dark:border dark:border-[#384C72] dark:bg-[#1B263F]">
              <span className="text-[#4B5563] dark:text-[#E2E8F0]">
                {t.alphabetBar.untilUnlock}{' '}
                <strong className="font-mono text-[#3B5BDB] dark:text-[#93C5FD]">
                  {horizon.nextChar}
                </strong>
                :
              </span>
              <div className="h-1.5 w-14 overflow-hidden rounded-full bg-[#DCE3F8] dark:bg-[#2C3B5C]">
                <div
                  className="h-full rounded-full bg-[#3B5BDB] transition-all duration-300 dark:bg-[#60A5FA]"
                  style={{ width: `${horizon.readinessPct}%` }}
                />
              </div>
              <span className="font-mono font-semibold tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                {horizon.readinessPct}%
              </span>
              <span className="text-[#6B7280] dark:text-[#CBD5E1]">
                ({t.alphabetBar.estRounds(horizon.estRoundsLeft)})
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B7280] dark:text-[#CBD5E1]">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#E03131] dark:bg-[#FB7185]" /> {t.alphabetBar.legendWeak}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#E67700] dark:bg-[#FBBF24]" /> {t.alphabetBar.legendLearning}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#2B8A3E] dark:bg-[#34D399]" /> {t.alphabetBar.legendMastered}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {letters.map(renderTile)}
        {digits.length > 0 && (
          <>
            <span className="mx-1 h-6 w-px bg-[#E6E9EF] dark:bg-[#34425E]" />
            {digits.map(renderTile)}
          </>
        )}
      </div>

      {selectedSymbol && selectedCues && (
        <div className="mt-3 rounded-xl border border-[#DCE3F8] bg-[#F8FAFF] p-3 text-xs dark:border-[#3A4D73] dark:bg-[#0D1119]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4DCF5] bg-white font-mono text-2xl font-bold text-[#1E232A] dark:border-[#42557A] dark:bg-[#1B2438] dark:text-white">
                {selectedSymbol.display}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-[#1E232A] dark:text-white">
                    {formatCodePretty(selectedSymbol.code)}
                  </span>
                  <div className="flex items-center gap-1">
                    {selectedCues.syllables.map((syl, i) => (
                      <span
                        key={i}
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] transition ${
                          activeElemIdx === i
                            ? 'bg-[#3B5BDB] font-semibold text-white dark:bg-[#4F75FF]'
                            : 'bg-white text-[#4B5563] dark:bg-[#1F2940] dark:text-[#E2E8F0]'
                        }`}
                      >
                        {syl}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280] dark:text-[#CBD5E1]">
                  {selectedSymbol.callword && (
                    <span>
                      {t.alphabetBar.callword}{' '}
                      <strong className="dark:text-white">{selectedSymbol.callword}</strong>
                    </span>
                  )}
                  {selectedCues.memoryCue && (
                    <span>
                      {settings.uiLanguage === 'ru'
                        ? selectedSymbol.ruTwin
                          ? t.alphabetBar.ruTwin
                          : t.alphabetBar.latinTwin
                        : t.alphabetBar.memoryCueLabel}{' '}
                      <strong className="dark:text-white">
                        {settings.uiLanguage === 'ru'
                          ? selectedSymbol.ruTwin ?? selectedSymbol.latinTwin
                          : selectedCues.memoryCue}
                      </strong>
                    </span>
                  )}
                  {selectedCues.note && <span>· {selectedCues.note}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playPreview(selectedSymbol)}
                className="flex items-center gap-1 rounded-lg bg-[#3B5BDB] px-2.5 py-1.5 font-medium text-white transition hover:bg-[#324EC2] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF]"
              >
                <Play className="h-3.5 w-3.5" />
                {t.alphabetBar.listen}
              </button>

              {selectedStats?.unlocked ? (
                <button
                  type="button"
                  onClick={() => onSetFocus(selectedSymbol.char)}
                  className="flex items-center gap-1 rounded-lg border border-[#D4DCF5] bg-white px-2.5 py-1.5 font-medium text-[#1E232A] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3F5175] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
                >
                  <Target className="h-3.5 w-3.5" />
                  {t.alphabetBar.setFocus}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onUnlockUpTo(selectedSymbol.char)}
                  className="flex items-center gap-1 rounded-lg border border-[#D4DCF5] bg-white px-2.5 py-1.5 font-medium text-[#1E232A] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3F5175] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
                >
                  <Unlock className="h-3.5 w-3.5" />
                  {t.alphabetBar.unlockUpTo}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedChar(null)}
                className="rounded-lg p-1.5 text-[#6B7280] hover:bg-black/5 dark:text-[#CBD5E1] dark:hover:bg-white/10"
                title={t.alphabetBar.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-4 border-t border-[#E4E9F7] pt-2 text-[11px] text-[#5A6270] dark:border-[#28344C] dark:text-[#CBD5E1]">
            {selectedStats?.unlocked ? (
              <>
                <span>
                  {t.alphabetBar.confidence}{' '}
                  <strong className="dark:text-white">
                    {Math.round(selectedStats.confidence * 100)}%
                  </strong>
                </span>
                <span>
                  {t.alphabetBar.attempts}{' '}
                  <strong className="dark:text-white">{selectedStats.attempts}</strong> (
                  {t.alphabetBar.correct} {selectedStats.correct})
                </span>
                {selectedStats.attempts > 0 && (
                  <span>
                    {t.alphabetBar.avgTime}{' '}
                    <strong className="dark:text-white">
                      {selectedStats.emaReactionMs} {t.unitMs}
                    </strong>
                  </span>
                )}
                {getConfusionPartners(selectedSymbol.char, settings.alphabet).length > 0 && (
                  <span>
                    {t.alphabetBar.confusedWith}{' '}
                    <strong className="text-[#E03131] dark:text-[#FDA4AF]">
                      {getConfusionPartners(selectedSymbol.char, settings.alphabet)
                        .map((p) => p.char)
                        .join(', ')}
                    </strong>
                  </span>
                )}
              </>
            ) : (
              <span className="flex items-center gap-1">
                <Lock className="h-3 w-3" /> {t.alphabetBar.lockedHint}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
