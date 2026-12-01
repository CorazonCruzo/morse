import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Delete,
  Headphones,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { encodeCustomTextToMorse, formatCodePretty } from '../data/alphabets';
import {
  type RadioAnswerComparison,
  type RadioMessageFormat,
  type RadioMessageItem,
  compareRadioSlots,
  getAvailableRadioPool,
  pickRadioMessage,
} from '../data/radioMessages';
import { getActiveSymbols } from '../engine/adaptive';
import { computeTokensSchedule, morseAudio } from '../engine/audio';
import type { ProgressProfile, UserSettings } from '../types/morse';
import { resolveTypedSymbol } from '../utils/keyboard';

interface RadioViewProps {
  profile: ProgressProfile;
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

type SessionTarget = 3 | 5 | 10 | null;

interface CopyPadState {
  cells: string[];
  cursor: number;
}

const FORMAT_OPTIONS: { id: RadioMessageFormat; label: string; hint: string }[] = [
  { id: 'auto', label: 'Авто', hint: 'Длина растёт вместе с открытыми буквами' },
  { id: 'word', label: 'Слова', hint: 'По 1 осмысленному слову' },
  { id: 'phrase', label: 'Фразы', hint: 'Короткие фразы из 2–3 слов' },
  { id: 'message', label: 'Радиограммы', hint: 'Сообщения из 4–6 слов' },
];

const SESSION_OPTIONS: { id: SessionTarget; label: string }[] = [
  { id: 3, label: '3' },
  { id: 5, label: '5' },
  { id: 10, label: '10' },
  { id: null, label: '∞' },
];

function createEmptyPad(messageText: string): CopyPadState {
  const len = messageText
    .split(' ')
    .filter(Boolean)
    .reduce((sum, w) => sum + w.length, 0);
  return {
    cells: Array.from({ length: len }, () => ''),
    cursor: 0,
  };
}

export function RadioView({
  profile,
  settings,
  onUpdateSettings,
}: RadioViewProps) {
  const activeSymbols = useMemo(
    () => getActiveSymbols(profile, settings.alphabet, settings.includeDigits),
    [profile, settings.alphabet, settings.includeDigits],
  );
  const unlockedCharsKey = useMemo(
    () => activeSymbols.map((s) => s.char).join(','),
    [activeSymbols],
  );

  const pool = useMemo(
    () => getAvailableRadioPool(activeSymbols.map((s) => s.char), settings.alphabet),
    [activeSymbols, settings.alphabet],
  );

  const [format, setFormat] = useState<RadioMessageFormat>('auto');
  const [sessionTarget, setSessionTarget] = useState<SessionTarget>(5);
  const [etherNoise, setEtherNoise] = useState(true);

  const [recentTexts, setRecentTexts] = useState<string[]>([]);
  const [currentMessage, setCurrentMessage] = useState<RadioMessageItem>(() =>
    pickRadioMessage(pool, 'auto', [], activeSymbols.length),
  );
  const [copyPad, setCopyPad] = useState<CopyPadState>(() =>
    createEmptyPad(currentMessage.text),
  );
  const [result, setResult] = useState<RadioAnswerComparison | null>(null);
  const [wasRevealed, setWasRevealed] = useState(false);

  // Separate session-only accuracy stats (never touches Keybr letter stats!)
  const [sessionCompleted, setSessionCompleted] = useState(0);
  const [sessionExact, setSessionExact] = useState(0);
  const [sessionAccSum, setSessionAccSum] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);

  // Playback progress
  const [isPlaying, setIsPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);
  const [previewWordIdx, setPreviewWordIdx] = useState<number | null>(null);

  const rafRef = useRef<number | null>(null);
  const playStartMsRef = useRef<number | null>(null);
  const playTotalMsRef = useRef<number>(1);
  const playbackGenRef = useRef(0);

  const expectedWords = useMemo(
    () => currentMessage.text.split(' ').filter(Boolean),
    [currentMessage.text],
  );

  const wordOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (const w of expectedWords) {
      offsets.push(acc);
      acc += w.length;
    }
    return offsets;
  }, [expectedWords]);

  const hasAnyInput = useMemo(
    () => copyPad.cells.some((c) => c !== ''),
    [copyPad.cells],
  );

  const encoded = useMemo(
    () => encodeCustomTextToMorse(currentMessage.text, settings.alphabet),
    [currentMessage.text, settings.alphabet],
  );

  const schedule = useMemo(
    () => computeTokensSchedule(encoded.tokens, settings.wpm, settings.farnsworthPauseMs),
    [encoded.tokens, settings.wpm, settings.farnsworthPauseMs],
  );

  const stopPlayback = useCallback(() => {
    playbackGenRef.current += 1;
    morseAudio.stopSequence();
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    playStartMsRef.current = null;
    setIsPlaying(false);
    setPlayProgress(0);
    setActiveWordIdx(null);
    setPreviewWordIdx(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  // Refresh message cleanly if alphabet or format changes
  const prevScopeRef = useRef(`${settings.alphabet}|${format}|${unlockedCharsKey}`);
  useEffect(() => {
    const scopeKey = `${settings.alphabet}|${format}|${unlockedCharsKey}`;
    if (prevScopeRef.current === scopeKey) return;
    const prevParts = prevScopeRef.current.split('|');
    const alphabetOrFormatChanged =
      prevParts[0] !== settings.alphabet || prevParts[1] !== format;
    prevScopeRef.current = scopeKey;

    if (alphabetOrFormatChanged) {
      stopPlayback();
      const next = pickRadioMessage(pool, format, [], activeSymbols.length);
      setCurrentMessage(next);
      setRecentTexts([next.text]);
      setCopyPad(createEmptyPad(next.text));
      setResult(null);
      setWasRevealed(false);
      setSessionDone(false);
    }
  }, [settings.alphabet, format, unlockedCharsKey, pool, activeSymbols.length, stopPlayback]);

  const playMessage = useCallback(
    (msgText = currentMessage.text, overrideWpm?: number, overridePause?: number) => {
      stopPlayback();
      const msgEncoded = encodeCustomTextToMorse(msgText, settings.alphabet);
      if (msgEncoded.tokens.length === 0) return;

      if (!settings.soundEnabled) {
        onUpdateSettings({ soundEnabled: true });
      }
      morseAudio.unlockAudio();

      const wpmToUse = overrideWpm ?? settings.wpm;
      const pauseToUse = overridePause ?? settings.farnsworthPauseMs;
      const gen = ++playbackGenRef.current;

      const localTokenWordMap: Record<number, number> = {};
      let wi = 0;
      for (const tok of msgEncoded.tokens) {
        if (tok.kind === 'space') wi += 1;
        else localTokenWordMap[tok.index] = wi;
      }

      setIsPlaying(true);
      setPlayProgress(0);

      const sched = morseAudio.playTokens(
        msgEncoded.tokens,
        {
          wpm: wpmToUse,
          toneHz: settings.toneHz,
          farnsworthPauseMs: pauseToUse,
          timbre: 'warm',
          etherNoise,
          soundEnabled: true,
          leadInMs: 25,
        },
        {
          onSegmentStart: (seg) => {
            if (playbackGenRef.current !== gen) return;
            setActiveWordIdx(localTokenWordMap[seg.tokenIndex] ?? null);
          },
          onComplete: () => {
            if (playbackGenRef.current !== gen) return;
            if (rafRef.current !== null) {
              cancelAnimationFrame(rafRef.current);
              rafRef.current = null;
            }
            playStartMsRef.current = null;
            setIsPlaying(false);
            setPlayProgress(1);
            setActiveWordIdx(null);
          },
        },
      );

      playStartMsRef.current = performance.now() + 25;
      playTotalMsRef.current = Math.max(150, sched.totalDurationMs);

      const tick = () => {
        if (playbackGenRef.current !== gen || playStartMsRef.current === null) return;
        const elapsed = Math.max(0, performance.now() - playStartMsRef.current);
        const pct = Math.min(1, elapsed / playTotalMsRef.current);
        setPlayProgress(pct);
        if (pct < 1) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [
      currentMessage.text,
      settings.alphabet,
      settings.soundEnabled,
      settings.wpm,
      settings.toneHz,
      settings.farnsworthPauseMs,
      etherNoise,
      onUpdateSettings,
      stopPlayback,
    ],
  );

  const playSingleWord = (word: string, wordIdx: number) => {
    stopPlayback();
    const wordEncoded = encodeCustomTextToMorse(word, settings.alphabet);
    if (wordEncoded.tokens.length === 0) return;
    if (!settings.soundEnabled) {
      onUpdateSettings({ soundEnabled: true });
    }
    morseAudio.unlockAudio();
    const gen = ++playbackGenRef.current;
    setPreviewWordIdx(wordIdx);
    morseAudio.playTokens(
      wordEncoded.tokens,
      {
        wpm: settings.wpm,
        toneHz: settings.toneHz,
        farnsworthPauseMs: settings.farnsworthPauseMs,
        timbre: 'warm',
        etherNoise: false,
        soundEnabled: true,
        leadInMs: 6,
      },
      {
        onComplete: () => {
          if (playbackGenRef.current !== gen) return;
          setPreviewWordIdx(null);
        },
      },
    );
  };

  const loadNextMessage = useCallback(
    (autoPlay = true, resetSession = false) => {
      stopPlayback();
      const nextRecent = resetSession
        ? []
        : [...recentTexts, currentMessage.text].slice(-10);
      const next = pickRadioMessage(pool, format, nextRecent, activeSymbols.length);
      setCurrentMessage(next);
      setRecentTexts([...nextRecent, next.text].slice(-10));
      setCopyPad(createEmptyPad(next.text));
      setResult(null);
      setWasRevealed(false);

      if (resetSession) {
        setSessionCompleted(0);
        setSessionExact(0);
        setSessionAccSum(0);
        setSessionDone(false);
      }

      if (autoPlay) {
        window.setTimeout(() => {
          playMessage(next.text);
        }, 40);
      }
    },
    [stopPlayback, recentTexts, currentMessage.text, pool, format, activeSymbols.length, playMessage],
  );

  const handleCheckAnswer = useCallback(() => {
    if (result || !hasAnyInput) return;
    stopPlayback();
    const comparison = compareRadioSlots(
      currentMessage.text,
      copyPad.cells,
      settings.alphabet,
    );
    setResult(comparison);

    const nextCompleted = sessionCompleted + 1;
    const nextExact = sessionExact + (comparison.isExact ? 1 : 0);
    const nextAccSum = sessionAccSum + comparison.accuracyPct;
    setSessionCompleted(nextCompleted);
    setSessionExact(nextExact);
    setSessionAccSum(nextAccSum);

    if (comparison.isExact) {
      morseAudio.playRewardChime('clean-round', settings.soundEnabled);
    }

    if (sessionTarget !== null && nextCompleted >= sessionTarget) {
      setSessionDone(true);
    }
  }, [
    result,
    hasAnyInput,
    stopPlayback,
    currentMessage.text,
    copyPad.cells,
    settings.alphabet,
    settings.soundEnabled,
    sessionCompleted,
    sessionExact,
    sessionAccSum,
    sessionTarget,
  ]);

  const handleRevealAnswer = () => {
    if (result) return;
    stopPlayback();
    setWasRevealed(true);
    const comparison = compareRadioSlots(
      currentMessage.text,
      copyPad.cells,
      settings.alphabet,
    );
    setResult(comparison);
    const nextCompleted = sessionCompleted + 1;
    setSessionCompleted(nextCompleted);
    setSessionAccSum((s) => s + comparison.accuracyPct);
    if (sessionTarget !== null && nextCompleted >= sessionTarget) {
      setSessionDone(true);
    }
  };

  const handleSlowDownAndReplay = () => {
    const nextWpm = Math.max(8, settings.wpm - 2);
    const nextPause = Math.min(900, settings.farnsworthPauseMs + 80);
    onUpdateSettings({ wpm: nextWpm, farnsworthPauseMs: nextPause });
    playMessage(currentMessage.text, nextWpm, nextPause);
  };

  // Global direct-to-skeleton keyboard handling:
  // - Focus can never be lost because keys go straight into the active letter cell
  // - Space is 100% ALWAYS Play / Stop (no text-input conflict!)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const isExternalTextField =
        target !== null &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type !== 'range' &&
            (target as HTMLInputElement).type !== 'checkbox'));
      if (isExternalTextField) return;

      const isRangeSlider =
        target !== null &&
        target.tagName === 'INPUT' &&
        (target as HTMLInputElement).type === 'range';

      // Space ALWAYS toggles playback everywhere in the app
      if (e.code === 'Space') {
        e.preventDefault();
        if (target && target !== document.body) {
          target.blur();
        }
        if (isPlaying) {
          stopPlayback();
        } else {
          playMessage();
        }
        return;
      }

      if (e.code === 'Enter') {
        if (result) {
          e.preventDefault();
          loadNextMessage(true, sessionDone);
        } else if (hasAnyInput) {
          e.preventDefault();
          handleCheckAnswer();
        }
        return;
      }

      if (result) return;

      // Navigation & editing inside skeleton cells
      if (e.code === 'Backspace') {
        e.preventDefault();
        setCopyPad((prev) => {
          const cells = [...prev.cells];
          if (prev.cursor < cells.length && cells[prev.cursor] !== '') {
            cells[prev.cursor] = '';
            return { cells, cursor: prev.cursor };
          }
          if (prev.cursor > 0) {
            const targetIdx = prev.cursor - 1;
            cells[targetIdx] = '';
            return { cells, cursor: targetIdx };
          }
          return prev;
        });
        return;
      }

      if (e.code === 'Delete') {
        e.preventDefault();
        setCopyPad((prev) => {
          if (prev.cursor >= prev.cells.length || prev.cells[prev.cursor] === '') {
            return prev;
          }
          const cells = [...prev.cells];
          cells[prev.cursor] = '';
          return { cells, cursor: prev.cursor };
        });
        return;
      }

      if (e.code === 'ArrowLeft' && !isRangeSlider) {
        e.preventDefault();
        setCopyPad((prev) => ({ ...prev, cursor: Math.max(0, prev.cursor - 1) }));
        return;
      }

      if (e.code === 'ArrowRight' && !isRangeSlider) {
        e.preventDefault();
        setCopyPad((prev) => ({
          ...prev,
          cursor: Math.min(prev.cells.length, prev.cursor + 1),
        }));
        return;
      }

      if (e.code === 'Home' && !isRangeSlider) {
        e.preventDefault();
        setCopyPad((prev) => ({ ...prev, cursor: 0 }));
        return;
      }

      if (e.code === 'End' && !isRangeSlider) {
        e.preventDefault();
        setCopyPad((prev) => ({ ...prev, cursor: prev.cells.length }));
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        if (wordOffsets.length > 1) {
          setCopyPad((prev) => {
            if (e.shiftKey) {
              const prevStart = [...wordOffsets]
                .reverse()
                .find((off) => off < prev.cursor);
              return { ...prev, cursor: prevStart ?? 0 };
            }
            const nextStart = wordOffsets.find((off) => off > prev.cursor);
            return { ...prev, cursor: nextStart ?? prev.cells.length };
          });
        }
        return;
      }

      // '?' explicitly marks a skipped/missed letter (checked before resolveTypedSymbol so RU Shift+7 works even with digits on)
      if (e.key === '?') {
        e.preventDefault();
        setCopyPad((prev) => {
          if (prev.cursor >= prev.cells.length) return prev;
          const cells = [...prev.cells];
          cells[prev.cursor] = '?';
          return { cells, cursor: prev.cursor + 1 };
        });
        return;
      }

      if (!e.isComposing) {
        const resolved = resolveTypedSymbol(e, settings.alphabet, settings.includeDigits);
        if (resolved) {
          e.preventDefault();
          if (target && target !== document.body) {
            target.blur();
          }
          setCopyPad((prev) => {
            if (prev.cursor >= prev.cells.length) return prev;
            const cells = [...prev.cells];
            cells[prev.cursor] = resolved;
            return { cells, cursor: prev.cursor + 1 };
          });
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isPlaying,
    stopPlayback,
    playMessage,
    result,
    hasAnyInput,
    handleCheckAnswer,
    loadNextMessage,
    sessionDone,
    wordOffsets,
    settings.alphabet,
    settings.includeDigits,
  ]);

  const avgSessionAcc =
    sessionCompleted > 0 ? Math.round(sessionAccSum / sessionCompleted) : null;
  const totalSec = (schedule.totalDurationMs / 1000).toFixed(1);
  const phrasesAndMessagesCount = pool.phrases.length + pool.messages.length;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#33415C] dark:bg-[#151B28]">
        {/* Header & unlocked inventory */}
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Headphones className="h-5 w-5 text-[#3B5BDB] dark:text-[#60A5FA]" />
              <h2 className="text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                Эфир — симулятор приёма сообщений
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#5A6270] dark:text-[#CBD5E1]">
              Осмысленные слова и фразы звучат целиком только из открытых букв. Печатай прямо в ячейки — без учёта скорости и без влияния на статистику курса.
            </p>
          </div>

          <div className="rounded-xl border border-[#CFD9F7] bg-[#F2F5FF] px-3 py-1.5 text-xs font-medium text-[#3B5BDB] dark:border-[#3E5582] dark:bg-[#192642] dark:text-[#DBEAFE]">
            Из {activeSymbols.length} открытых букв: <strong>{pool.words.length}</strong> слов
            {phrasesAndMessagesCount > 0 && (
              <>
                {' '}· <strong>{phrasesAndMessagesCount}</strong> фраз
              </>
            )}
          </div>
        </div>

        {activeSymbols.length < 3 && (
          <div className="mb-4 rounded-xl border border-[#FDE3BE] bg-[#FFF9ED] px-3.5 py-2.5 text-xs text-[#B45309] dark:border-[#F59E0B]/60 dark:bg-[#2D1F0A] dark:text-[#FDE68A]">
            Сейчас открыто только 2 буквы — полноценные слова (например, `EAT`, `TEA`) появятся сразу после открытия 3-й буквы, а фразы вроде `MEET ME AT NINE` — с ростом алфавита. Можно уже попробовать короткие сигналы или открыть нужные буквы кликом по шкале выше.
          </div>
        )}

        {/* Controls row: format, session target, ether noise */}
        <div className="grid gap-3 rounded-xl border border-[#E4E8F0] bg-[#FAFBFC] p-3.5 text-xs lg:grid-cols-12 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          <div className="lg:col-span-6">
            <div className="mb-1.5 font-medium text-[#4B5563] dark:text-[#CBD5E1]">
              Тип сообщений
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FORMAT_OPTIONS.map((opt) => {
                const unavailable =
                  (opt.id === 'phrase' && pool.phrases.length === 0) ||
                  (opt.id === 'message' && pool.messages.length === 0);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={unavailable}
                    title={
                      unavailable
                        ? 'Откроется, когда будет доступно больше букв'
                        : opt.hint
                    }
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setFormat(opt.id);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 font-medium transition-colors duration-75 disabled:cursor-not-allowed disabled:opacity-40 ${
                      format === opt.id
                        ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                        : 'border-[#DCE1EA] bg-white text-[#4B5563] hover:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="mb-1.5 font-medium text-[#4B5563] dark:text-[#CBD5E1]">
              Сообщений в сеансе
            </div>
            <div className="flex gap-1">
              {SESSION_OPTIONS.map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setSessionTarget(opt.id);
                    setSessionDone(false);
                  }}
                  className={`flex-1 rounded-lg border py-1.5 font-mono font-semibold transition-colors duration-75 ${
                    sessionTarget === opt.id
                      ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                      : 'border-[#DCE1EA] bg-white text-[#4B5563] hover:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 lg:col-span-3 lg:justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setEtherNoise((v) => !v);
              }}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-medium transition-colors duration-75 ${
                etherNoise
                  ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                  : 'border-[#DCE1EA] bg-white text-[#4B5563] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#CBD5E1]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Шум эфира</span>
            </button>
          </div>
        </div>

        {/* Inline WPM + Farnsworth pause sliders */}
        <div className="mt-3 grid gap-3 rounded-xl border border-[#E4E8F0] bg-[#FAFBFC] px-3.5 py-2.5 text-xs sm:grid-cols-2 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          <label className="block">
            <div className="mb-1 flex justify-between font-medium text-[#4B5563] dark:text-[#E2E8F0]">
              <span>Скорость знака</span>
              <span className="font-mono text-[#3B5BDB] dark:text-[#93C5FD]">
                {settings.wpm} WPM
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={28}
              step={1}
              value={settings.wpm}
              onChange={(e) => onUpdateSettings({ wpm: Number(e.target.value) })}
              onPointerUp={(e) => e.currentTarget.blur()}
              className="w-full accent-[#4F75FF]"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between font-medium text-[#4B5563] dark:text-[#E2E8F0]">
              <span>Пауза между буквами (Фарнсворт)</span>
              <span className="font-mono text-[#3B5BDB] dark:text-[#93C5FD]">
                +{settings.farnsworthPauseMs} мс
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={900}
              step={40}
              value={settings.farnsworthPauseMs}
              onChange={(e) =>
                onUpdateSettings({ farnsworthPauseMs: Number(e.target.value) })
              }
              onPointerUp={(e) => e.currentTarget.blur()}
              className="w-full accent-[#4F75FF]"
            />
          </label>
        </div>

        {/* Session completion celebration banner */}
        {sessionDone && sessionTarget !== null && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B2F2BB] bg-[#EBFBEE] px-4 py-3 text-xs dark:border-[#22C55E]/70 dark:bg-[#0D2B1E] dark:text-[#ECFDF5]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#2B8A3E] dark:text-[#4ADE80]" />
              <span>
                Сеанс из <strong>{sessionTarget}</strong> сообщений завершён! Точно принято:{' '}
                <strong>
                  {sessionExact} из {sessionTarget}
                </strong>
                {avgSessionAcc !== null ? ` · средняя точность ${avgSessionAcc}%` : ''}.
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                loadNextMessage(true, true);
              }}
              className="rounded-lg bg-[#2B8A3E] px-3 py-1.5 font-semibold text-white hover:bg-[#237032] dark:bg-[#16A34A] dark:hover:bg-[#22C55E]"
            >
              Новый сеанс
            </button>
          </div>
        )}

        {/* Receiver Deck */}
        <div className="mt-4 rounded-2xl border border-[#CFD9F7] bg-[#F5F7FF] p-5 dark:border-[#3A4F78] dark:bg-[#101726]">
          {/* Session stats & quick actions */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#4B5563] dark:text-[#CBD5E1]">
              <span className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 font-semibold text-[#1E232A] shadow-sm dark:border dark:border-[#364769] dark:bg-[#182236] dark:text-[#FFFFFF]">
                <Radio
                  className={`h-3.5 w-3.5 ${
                    isPlaying
                      ? 'animate-pulse text-[#2B8A3E] dark:text-[#4ADE80]'
                      : 'text-[#3B5BDB] dark:text-[#60A5FA]'
                  }`}
                />
                {sessionTarget !== null
                  ? `Сообщение ${Math.min(sessionTarget, sessionCompleted + (result ? 0 : 1))} / ${sessionTarget}`
                  : `Сообщение #${sessionCompleted + (result ? 0 : 1)}`}
              </span>
              {sessionCompleted > 0 && (
                <span className="tabular-nums">
                  Точно: <strong className="dark:text-white">{sessionExact}</strong> · Средняя точность:{' '}
                  <strong className="dark:text-white">{avgSessionAcc}%</strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleSlowDownAndReplay();
                }}
                title="Уменьшить скорость на 2 WPM, увеличить паузу и переслушать"
                className="rounded-lg border border-[#DCE1EA] bg-white px-2.5 py-1 font-medium text-[#4B5563] hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]"
              >
                Медленнее (−2 WPM)
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  loadNextMessage(true, false);
                }}
                className="flex items-center gap-1 rounded-lg border border-[#DCE1EA] bg-white px-2.5 py-1 font-medium text-[#4B5563] hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Другое
              </button>
            </div>
          </div>

          {/* Primary play button & live signal timeline */}
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isPlaying ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    stopPlayback();
                  }}
                  className="flex items-center gap-2 rounded-xl bg-[#E03131] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C92A2A] dark:bg-[#E11D48] dark:hover:bg-[#BE123C]"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>Стоп</span>
                  <span className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">
                    Пробел
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    playMessage();
                  }}
                  className="flex items-center gap-2 rounded-xl bg-[#3B5BDB] px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#2F4AC4] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF] dark:shadow-[0_0_20px_rgba(79,117,255,0.35)]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Слушать сообщение</span>
                  <span className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">
                    Пробел
                  </span>
                </button>
              )}

              <span className="font-mono text-xs text-[#5A6270] dark:text-[#CBD5E1]">
                {expectedWords.length}{' '}
                {expectedWords.length === 1
                  ? 'слово'
                  : expectedWords.length <= 4
                    ? 'слова'
                    : 'слов'}{' '}
                · ~{totalSec} сек
              </span>
            </div>

            {/* Live transmission bar */}
            <div className="w-full max-w-xl">
              <div className="h-2 overflow-hidden rounded-full bg-[#DCE3F8] dark:bg-[#22304C]">
                <div
                  className={`h-full rounded-full transition-[width] duration-75 ${
                    isPlaying
                      ? 'bg-[#3B5BDB] dark:bg-[#60A5FA]'
                      : playProgress >= 1
                        ? 'bg-[#2B8A3E] dark:bg-[#34D399]'
                        : 'bg-[#94A3B8]'
                  }`}
                  style={{ width: `${Math.round(playProgress * 100)}%` }}
                />
              </div>
            </div>

            {/* Interactive direct-typing crossword skeleton (always on — Space is 100% playback!) */}
            <div
              className="mt-2 flex flex-wrap items-center justify-center gap-3"
              aria-label="Ячейки для ввода сообщения"
            >
              {expectedWords.map((w, wi) => {
                const isSoundingWord = isPlaying && activeWordIdx === wi;
                const wordStart = wordOffsets[wi] ?? 0;
                const wordResult = result?.words[wi];

                return (
                  <div
                    key={`${currentMessage.text}-${wi}`}
                    className={`flex items-center gap-1.5 rounded-2xl border px-2.5 py-2 transition-colors duration-100 ${
                      isSoundingWord
                        ? 'border-[#3B5BDB] bg-[#EEF2FF] shadow-sm dark:border-[#60A5FA] dark:bg-[#1C2E54]'
                        : 'border-[#DCE1EA] bg-white/85 dark:border-[#2E3C56] dark:bg-[#151E30]'
                    }`}
                  >
                    {[...w].map((_, ci) => {
                      const flatIdx = wordStart + ci;
                      const value = copyPad.cells[flatIdx] ?? '';
                      const isActive = !result && copyPad.cursor === flatIdx;
                      const isSkipped = value === '?';
                      const charResult = wordResult?.chars[ci];

                      let cellStyle =
                        'border-[#CBD5E1] bg-white text-[#1E232A] hover:border-[#94A3B8] dark:border-[#475569] dark:bg-[#0D1119] dark:text-[#FFFFFF] dark:hover:border-[#64748B]';

                      if (result && charResult) {
                        cellStyle = charResult.ok
                          ? 'border-[#2B8A3E] bg-[#EBFBEE] text-[#2B8A3E] dark:border-[#34D399] dark:bg-[#0D2B1E] dark:text-[#6EE7B7]'
                          : 'border-[#E03131] bg-[#FFF5F5] text-[#E03131] dark:border-[#FB7185] dark:bg-[#2E141E] dark:text-[#FDA4AF]';
                      } else if (isActive) {
                        cellStyle =
                          'border-[#3B5BDB] bg-[#EEF2FF] text-[#1E232A] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1D3059] dark:text-[#FFFFFF] dark:ring-[#60A5FA]/35';
                      } else if (isSkipped) {
                        cellStyle =
                          'border-[#F59E0B]/60 bg-[#FFF9ED] text-[#B45309] dark:border-[#F59E0B]/65 dark:bg-[#2D1F0A] dark:text-[#FDE68A]';
                      } else if (value !== '') {
                        cellStyle =
                          'border-[#3B5BDB]/55 bg-[#F4F7FF] text-[#1E232A] dark:border-[#60A5FA]/65 dark:bg-[#172542] dark:text-[#FFFFFF]';
                      } else if (isSoundingWord) {
                        cellStyle =
                          'border-[#3B5BDB]/50 bg-white text-[#1E232A] dark:border-[#93C5FD]/60 dark:bg-[#101A2E] dark:text-[#FFFFFF]';
                      }

                      return (
                        <button
                          key={ci}
                          type="button"
                          disabled={Boolean(result)}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            if (!result) {
                              setCopyPad((prev) => ({ ...prev, cursor: flatIdx }));
                            }
                          }}
                          aria-label={`Слово ${wi + 1}, буква ${ci + 1}`}
                          className={`flex h-11 w-9 select-none items-center justify-center rounded-xl border-2 font-mono text-lg font-bold uppercase transition-all duration-75 sm:h-12 sm:w-10 sm:text-xl ${cellStyle}`}
                        >
                          {value !== '' ? (
                            <span>{value}</span>
                          ) : isActive ? (
                            <span className="animate-caret inline-block h-5 w-0.5 rounded-full bg-[#3B5BDB] dark:bg-[#93C5FD]" />
                          ) : result ? (
                            <span className="text-sm opacity-45">?</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary check / clear / next action bar */}
          <div className="mx-auto mt-5 flex max-w-xl flex-wrap items-center justify-center gap-2.5">
            {!result ? (
              <>
                <button
                  type="button"
                  disabled={!hasAnyInput}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleCheckAnswer();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2B8A3E] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#237032] disabled:opacity-40 dark:bg-[#16A34A] dark:hover:bg-[#22C55E]"
                >
                  <span>Проверить</span>
                  <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                    Enter
                  </span>
                </button>

                {hasAnyInput && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setCopyPad(createEmptyPad(currentMessage.text));
                    }}
                    title="Очистить все ячейки"
                    className="flex items-center gap-1.5 rounded-xl border border-[#DCE1EA] bg-white px-3.5 py-2.5 text-xs font-medium text-[#4B5563] transition hover:border-[#E03131] hover:text-[#E03131] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#FB7185] dark:hover:text-[#FDA4AF]"
                  >
                    <Delete className="h-3.5 w-3.5" />
                    <span>Очистить</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleRevealAnswer();
                  }}
                  className="rounded-xl border border-[#DCE1EA] bg-white px-3.5 py-2.5 text-xs font-medium text-[#4B5563] transition hover:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]"
                >
                  Ответ
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  loadNextMessage(true, sessionDone);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#3B5BDB] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2F4AC4] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF]"
              >
                <span>{sessionDone ? 'Новый сеанс' : 'Дальше'}</span>
                <ArrowRight className="h-4 w-4" />
                <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                  Enter
                </span>
              </button>
            )}
          </div>

          <div className="mx-auto mt-3 max-w-2xl text-center text-[11px] leading-relaxed text-[#5A6270] dark:text-[#CBD5E1]">
            <kbd>Пробел</kbd> слушать / стоп · <kbd>Backspace</kbd> стереть ·{' '}
            <kbd>?</kbd> или <kbd>→</kbd> пропустить букву
            {expectedWords.length > 1 ? (
              <>
                {' '}· <kbd>Tab</kbd> следующее слово
              </>
            ) : null}{' '}
            · <kbd>Enter</kbd> проверить и дальше · раскладка любая
          </div>

          {/* Post-check diff & interactive word dissection */}
          {result && (
            <div
              className={`mx-auto mt-4 max-w-xl rounded-xl border p-4 text-xs ${
                result.isExact
                  ? 'border-[#B2F2BB] bg-[#EBFBEE] dark:border-[#22C55E]/70 dark:bg-[#0D2B1E]'
                  : 'border-[#DCE3F8] bg-white dark:border-[#384A6E] dark:bg-[#151E30]'
              }`}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                  {result.isExact
                    ? 'Чистый приём — 100%!'
                    : wasRevealed
                      ? 'Расшифровка передачи (нажми на любое слово, чтобы переслушать):'
                      : `Точность приёма: ${result.accuracyPct}% (совпало ${result.wordsMatched} из ${result.totalWords})`}
                </div>
              </div>

              {/* Word-by-word & letter-by-letter diff + click to replay any word */}
              <div className="flex flex-wrap gap-2">
                {result.words.map((w, wi) => {
                  const wordEncoded = encodeCustomTextToMorse(w.expected, settings.alphabet);
                  const isPreviewing = previewWordIdx === wi;
                  return (
                    <button
                      key={wi}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        playSingleWord(w.expected, wi);
                      }}
                      title={`Послушать слово «${w.expected}»`}
                      className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                        isPreviewing
                          ? 'border-[#3B5BDB] bg-[#EEF2FF] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1C2E54]'
                          : w.matched
                            ? 'border-[#B2F2BB] bg-white hover:border-[#2B8A3E] dark:border-[#22C55E]/65 dark:bg-[#10261D]'
                            : 'border-[#FAD2D2] bg-[#FFF5F5] hover:border-[#E03131] dark:border-[#FB7185]/70 dark:bg-[#2E141E]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Volume2 className="h-3 w-3 text-[#3B5BDB] dark:text-[#93C5FD]" />
                        <span className="font-mono text-sm font-bold tracking-wider">
                          {w.chars.map((cd, ci) => (
                            <span
                              key={ci}
                              className={
                                cd.ok
                                  ? 'text-[#2B8A3E] dark:text-[#6EE7B7]'
                                  : 'text-[#E03131] underline decoration-dotted dark:text-[#FDA4AF]'
                              }
                            >
                              {cd.expected}
                            </span>
                          ))}
                        </span>
                      </div>

                      {!w.matched && w.actual && (
                        <div className="mt-0.5 font-mono text-[10px] text-[#6B7280] dark:text-[#CBD5E1]">
                          введено: {w.actual}
                        </div>
                      )}

                      <div className="mt-1 font-mono text-[10px] text-[#5A6270] dark:text-[#94A3B8]">
                        {wordEncoded.tokens
                          .filter((t): t is Extract<typeof t, { kind: 'char' }> => t.kind === 'char')
                          .map((t) => formatCodePretty(t.code))
                          .join('  ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
