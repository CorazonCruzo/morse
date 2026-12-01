import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Play,
  Radio,
  Repeat,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import {
  buildCustomLessonPlan,
  encodeCustomTextToMorse,
  type EncodedMorseToken,
} from '../data/alphabets';
import { computeTokensSchedule, morseAudio } from '../engine/audio';
import { downloadMorseWav, renderMorseWavBuffer } from '../engine/wav';
import type { MorseTimbre, UserSettings } from '../types/morse';

interface StudioViewProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onStartPractice: (text: string) => void;
}

const STUDIO_PRESETS: { label: string; text: string }[] = [
  { label: 'SOS', text: 'SOS' },
  { label: 'CQ Радио', text: 'CQ DE MORSE K' },
  { label: 'Худож. (EN)', text: 'STAY CURIOUS 73' },
  { label: 'Худож. (RU)', text: 'СВЕТИ ВСЕГДА' },
  { label: 'Эфир', text: 'ТИШИНА В ЭФИРЕ 73' },
];

const TIMBRE_OPTIONS: { id: MorseTimbre; label: string; hint: string }[] = [
  { id: 'sine', label: 'Чистый тон', hint: 'Классический радиосигнал' },
  { id: 'warm', label: 'Тёплый', hint: 'Мягкие гармоники' },
  { id: 'beacon', label: 'Маяк', hint: 'Кристальный колокольный оттенок' },
];

type CharToken = Extract<EncodedMorseToken, { kind: 'char' }>;

export function StudioView({
  settings,
  onUpdateSettings,
  onStartPractice,
}: StudioViewProps) {
  const [text, setText] = useState('STAY CURIOUS 73');
  const [timbre, setTimbre] = useState<MorseTimbre>('sine');
  const [etherNoise, setEtherNoise] = useState(false);
  const [loop, setLoop] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTokenIdx, setActiveTokenIdx] = useState<number | null>(null);
  const [activeElementIdx, setActiveElementIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const loopRef = useRef(loop);
  loopRef.current = loop;
  const playbackGenRef = useRef(0);
  const loopTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const encoded = useMemo(
    () => encodeCustomTextToMorse(text, settings.alphabet),
    [text, settings.alphabet],
  );

  const schedule = useMemo(
    () => computeTokensSchedule(encoded.tokens, settings.wpm, settings.farnsworthPauseMs),
    [encoded.tokens, settings.wpm, settings.farnsworthPauseMs],
  );

  const practicePlan = useMemo(
    () => buildCustomLessonPlan(text, settings.alphabet),
    [text, settings.alphabet],
  );

  const wordGroups = useMemo(() => {
    const groups: CharToken[][] = [];
    let current: CharToken[] = [];
    for (const tok of encoded.tokens) {
      if (tok.kind === 'space') {
        if (current.length > 0) {
          groups.push(current);
          current = [];
        }
      } else {
        current.push(tok);
      }
    }
    if (current.length > 0) groups.push(current);
    return groups;
  }, [encoded.tokens]);

  const stopPlayback = useCallback(() => {
    playbackGenRef.current += 1;
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
    morseAudio.stopSequence();
    setIsPlaying(false);
    setActiveTokenIdx(null);
    setActiveElementIdx(null);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, [stopPlayback]);

  useEffect(() => {
    if (isPlaying) {
      stopPlayback();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const startPlayback = useCallback(() => {
    if (encoded.tokens.length === 0) return;
    if (!settings.soundEnabled) {
      onUpdateSettings({ soundEnabled: true });
    }
    morseAudio.unlockAudio();

    const gen = ++playbackGenRef.current;
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }

    const runCycle = () => {
      if (playbackGenRef.current !== gen) return;
      setIsPlaying(true);
      morseAudio.playTokens(
        encoded.tokens,
        {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          farnsworthPauseMs: settings.farnsworthPauseMs,
          timbre,
          soundEnabled: true,
          leadInMs: 8,
        },
        {
          onSegmentStart: (seg) => {
            if (playbackGenRef.current !== gen) return;
            setActiveTokenIdx(seg.tokenIndex);
            setActiveElementIdx(seg.elementIndex);
          },
          onComplete: () => {
            if (playbackGenRef.current !== gen) return;
            setActiveTokenIdx(null);
            setActiveElementIdx(null);
            if (loopRef.current) {
              loopTimerRef.current = window.setTimeout(runCycle, 420);
            } else {
              setIsPlaying(false);
            }
          },
        },
      );
    };

    runCycle();
  }, [
    encoded.tokens,
    settings.soundEnabled,
    settings.wpm,
    settings.toneHz,
    settings.farnsworthPauseMs,
    timbre,
    onUpdateSettings,
  ]);

  const handlePreviewChar = (tok: CharToken) => {
    stopPlayback();
    if (!settings.soundEnabled) {
      onUpdateSettings({ soundEnabled: true });
    }
    morseAudio.unlockAudio();
    setActiveTokenIdx(tok.index);
    morseAudio.playCodes(
      [tok.code],
      {
        wpm: settings.wpm,
        toneHz: settings.toneHz,
        timbre,
        soundEnabled: true,
        leadInMs: 4,
      },
      {
        onSegmentStart: (seg) => {
          setActiveTokenIdx(tok.index);
          setActiveElementIdx(seg.elementIndex);
        },
        onComplete: () => {
          setActiveTokenIdx(null);
          setActiveElementIdx(null);
        },
      },
    );
  };

  const handleDownloadWav = () => {
    if (schedule.segments.length === 0) return;
    const wavBuffer = renderMorseWavBuffer(encoded.tokens, {
      wpm: settings.wpm,
      toneHz: settings.toneHz,
      farnsworthPauseMs: settings.farnsworthPauseMs,
      timbre,
      etherNoise,
    });
    const slug =
      text
        .trim()
        .toLowerCase()
        .replace(/[^a-zа-яё0-9]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28) || 'signal';
    downloadMorseWav(wavBuffer, `morse-${slug}-${settings.wpm}wpm.wav`);
  };

  const handleCopyCode = async () => {
    if (!encoded.prettyNotation) return;
    try {
      await navigator.clipboard.writeText(encoded.prettyNotation);
      setCopied(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const handleTrainPhrase = () => {
    stopPlayback();
    onStartPractice(text);
  };

  const totalSec = ((schedule.totalDurationMs + 300) / 1000).toFixed(1);
  const charCount = encoded.tokens.filter((t) => t.kind === 'char').length;

  // Global Space shortcut to play/stop when not typing inside textarea/inputs
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' &&
            (target as HTMLInputElement).type !== 'range' &&
            (target as HTMLInputElement).type !== 'checkbox'))
      ) {
        return;
      }
      e.preventDefault();
      if (isPlaying) {
        stopPlayback();
      } else if (charCount > 0) {
        startPlayback();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPlaying, stopPlayback, startPlayback, charCount]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#33415C] dark:bg-[#151B28]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
              Студия своего текста и .WAV
            </h2>
            <p className="mt-0.5 text-xs text-[#5A6270] dark:text-[#CBD5E1]">
              Введите фразу на латинице или кириллице — слушайте в реальном времени, скачивайте чистый `.wav` для музыки, видео или арт-проектов и отрабатывайте свой текст в тренажёре.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STUDIO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setText(preset.text)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-75 ${
                  text.trim().toUpperCase() === preset.text
                    ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                    : 'border-[#E6E9EF] bg-[#F8F9FA] text-[#5A6270] hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#CBD5E1] dark:hover:border-[#60A5FA] dark:hover:text-[#FFFFFF]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input box */}
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Например: STAY CURIOUS 73 или СВЕТИ ВСЕГДА..."
          className="w-full rounded-xl border border-[#D4DCF5] bg-[#FAFBFC] px-3.5 py-2.5 font-mono text-sm text-[#1E232A] outline-none transition focus:border-[#3B5BDB] focus:bg-white focus:ring-2 focus:ring-[#3B5BDB]/15 dark:border-[#3B4B6B] dark:bg-[#0D1119] dark:text-[#FFFFFF] dark:placeholder-[#94A3B8] dark:focus:border-[#60A5FA]"
        />

        {encoded.unsupportedChars.length > 0 && (
          <div className="mt-2 text-[11px] text-[#B45309] dark:text-[#FDE68A]">
            Пропущены символы без стандартного кода Морзе:{' '}
            <span className="font-mono">{encoded.unsupportedChars.join(' ')}</span>
          </div>
        )}

        {/* Controls toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E8F0] bg-[#FAFBFC] px-3.5 py-3 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          <div className="flex flex-wrap items-center gap-2">
            {isPlaying ? (
              <button
                type="button"
                onClick={stopPlayback}
                className="flex items-center gap-1.5 rounded-xl bg-[#E03131] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#C92A2A] dark:bg-[#E11D48] dark:hover:bg-[#BE123C]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Стоп</span>
                <span className="ml-0.5 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                  Пробел
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={startPlayback}
                disabled={charCount === 0}
                className="flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#324EC2] disabled:opacity-40 dark:bg-[#4F75FF] dark:hover:bg-[#6688FF]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Слушать</span>
                <span className="ml-0.5 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">
                  Пробел
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLoop((v) => !v)}
              title="Повторять фразу по кругу"
              className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium transition-colors duration-75 ${
                loop
                  ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                  : 'border-[#E6E9EF] bg-white text-[#5A6270] hover:border-[#CBD5E1] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              Повтор
            </button>

            <span className="ml-1 font-mono text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
              {charCount} зн. · ~{totalSec} сек
            </span>
          </div>

          {/* Timbre selector */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 flex items-center gap-1 text-[11px] font-medium text-[#5A6270] dark:text-[#CBD5E1]">
              <Volume2 className="h-3.5 w-3.5" />
              Тембр:
            </span>
            {TIMBRE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.hint}
                onClick={() => setTimbre(opt.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-75 ${
                  timbre === opt.id
                    ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE]'
                    : 'border-[#E6E9EF] bg-white text-[#5A6270] hover:border-[#CBD5E1] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Speed, pitch, and artistic ether noise sliders */}
        <div className="mt-3 grid gap-3 rounded-xl border border-[#E4E8F0] bg-[#FAFBFC] px-3.5 py-3 text-xs sm:grid-cols-3 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          <label className="block">
            <div className="mb-1 flex justify-between font-medium text-[#4B5563] dark:text-[#E2E8F0]">
              <span>Скорость</span>
              <span className="font-mono text-[#3B5BDB] dark:text-[#93C5FD]">
                {settings.wpm} WPM
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={30}
              step={1}
              value={settings.wpm}
              onChange={(e) => onUpdateSettings({ wpm: Number(e.target.value) })}
              className="w-full accent-[#4F75FF]"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between font-medium text-[#4B5563] dark:text-[#E2E8F0]">
              <span>Высота тона</span>
              <span className="font-mono text-[#3B5BDB] dark:text-[#93C5FD]">
                {settings.toneHz} Гц
              </span>
            </div>
            <input
              type="range"
              min={450}
              max={850}
              step={25}
              value={settings.toneHz}
              onChange={(e) => onUpdateSettings({ toneHz: Number(e.target.value) })}
              className="w-full accent-[#4F75FF]"
            />
          </label>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E6E9EF] bg-white px-3 py-2 font-medium text-[#4B5563] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F8FAFC]">
              <input
                type="checkbox"
                checked={etherNoise}
                onChange={(e) => setEtherNoise(e.target.checked)}
                className="accent-[#4F75FF]"
              />
              <Sparkles className="h-3.5 w-3.5 text-[#3B5BDB] dark:text-[#93C5FD]" />
              <span>Шум эфира в .WAV</span>
            </label>
          </div>
        </div>

        {/* Live synchronized visual Morse sheet */}
        <div className="mt-4 rounded-xl border border-[#E4E8F0] bg-[#F8F9FA] p-4 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          {wordGroups.length === 0 ? (
            <div className="py-4 text-center text-xs text-[#6B7280] dark:text-[#CBD5E1]">
              Введите текст выше, чтобы увидеть и услышать ритм точек и тире.
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
              {wordGroups.map((word, wi) => (
                <div key={wi} className="flex flex-wrap items-center gap-1.5">
                  {wi > 0 && (
                    <span className="px-1 font-mono text-sm font-bold text-[#9CA3AF] dark:text-[#94A3B8]">
                      /
                    </span>
                  )}
                  {word.map((tok) => {
                    const isCharActive = activeTokenIdx === tok.index;
                    return (
                      <button
                        key={tok.index}
                        type="button"
                        onClick={() => handlePreviewChar(tok)}
                        title={`Послушать ${tok.normalized}`}
                        className={`flex min-w-[46px] flex-col items-center rounded-lg border px-2 py-1.5 transition-colors duration-75 ${
                          isCharActive
                            ? 'border-[#3B5BDB] bg-[#EEF2FF] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1C2E54] dark:ring-[#60A5FA]/40'
                            : 'border-[#DCE1EA] bg-white hover:border-[#3B5BDB] dark:border-[#34425E] dark:bg-[#172033] dark:hover:border-[#60A5FA]'
                        }`}
                      >
                        <span
                          className={`font-mono text-sm font-bold ${
                            isCharActive
                              ? 'text-[#3B5BDB] dark:text-[#FFFFFF]'
                              : 'text-[#1E232A] dark:text-[#F8FAFC]'
                          }`}
                        >
                          {tok.normalized}
                        </span>
                        <div className="mt-1 flex items-center gap-0.5">
                          {[...tok.code].map((el, ei) => {
                            const isElActive =
                              isCharActive && activeElementIdx === ei;
                            return (
                              <span
                                key={ei}
                                className={`inline-block h-1.5 rounded-full transition-colors duration-75 ${
                                  el === '-' ? 'w-3.5' : 'w-1.5'
                                } ${
                                  isElActive
                                    ? 'bg-[#3B5BDB] shadow-[0_0_8px_rgba(76,110,245,0.65)] dark:bg-[#60A5FA] dark:shadow-[0_0_10px_rgba(96,165,250,0.85)]'
                                    : isCharActive
                                      ? 'bg-[#3B5BDB]/80 dark:bg-[#93C5FD]'
                                      : 'bg-[#4B5563] dark:bg-[#CBD5E1]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Copyable notation + Export & Practice CTAs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 rounded-xl border border-[#E4E8F0] bg-[#FAFBFC] px-3 py-2 font-mono text-xs text-[#4B5563] dark:border-[#2E3B54] dark:bg-[#0D1119] dark:text-[#E2E8F0]">
            <div className="truncate">{encoded.prettyNotation || '—'}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!encoded.prettyNotation}
              className="flex items-center gap-1.5 rounded-xl border border-[#E6E9EF] bg-white px-3 py-2 text-xs font-medium text-[#4B5563] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] disabled:opacity-40 dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#2B8A3E] dark:text-[#4ADE80]" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Копировать · −</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadWav}
              disabled={schedule.segments.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-[#CFD9F7] bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#3B5BDB] transition hover:bg-[#E0E7FF] disabled:opacity-40 dark:border-[#4B68A1] dark:bg-[#1C2D52] dark:text-[#DBEAFE] dark:hover:bg-[#253B6B]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Скачать .WAV</span>
            </button>

            <button
              type="button"
              onClick={handleTrainPhrase}
              disabled={!practicePlan}
              className="flex items-center gap-1.5 rounded-xl bg-[#2B8A3E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#237032] disabled:opacity-40 dark:bg-[#16A34A] dark:hover:bg-[#22C55E]"
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Тренироваться на этом тексте</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
