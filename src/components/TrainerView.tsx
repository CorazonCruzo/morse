import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Delete,
  Ear,
  Eye,
  Flame,
  HelpCircle,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { formatCodePretty, getSymbolMap, getSymbolsForAlphabet } from '../data/alphabets';
import { getActiveSymbols, getGroupMode } from '../engine/adaptive';
import { morseAudio } from '../engine/audio';
import { classifyPressDuration, codeToSymbol } from '../engine/keyer';
import {
  getLocalizedSymbolCues,
  getTranslations,
  localizeCoachBrief,
} from '../i18n';
import type {
  LessonPlan,
  ProgressProfile,
  SymbolDef,
  TrainingMode,
  UserSettings,
} from '../types/morse';
import { getRuQwertyHint, resolveTypedSymbol } from '../utils/keyboard';
import { RhythmStrip } from './RhythmStrip';

export interface RoundSummary {
  total: number;
  correctFirstTry: number;
  avgReactionMs: number | null;
  deltas?: Record<string, number>;
  praiseText?: string;
  unlockedChar?: string | null;
}

interface TrainerViewProps {
  profile: ProgressProfile;
  settings: UserSettings;
  lesson: LessonPlan;
  unlockedBannerChar: string | null;
  lastRound: RoundSummary | null;
  onDismissBanner: () => void;
  onRecordAttempt: (params: {
    expected: string;
    actual: string | null;
    prevChar: string | null;
    reactionMs: number;
    firstTry: boolean;
    ignoreSpeed?: boolean;
  }) => void;
  onCompleteRound: (summary: RoundSummary) => void;
  onSkipRound: () => void;
  onExitTargetedMode: () => void;
  onExitCustomMode?: () => void;
}

type SlotOutcome = 'pending' | 'clean' | 'corrected';

export function TrainerView({
  profile,
  settings,
  lesson,
  unlockedBannerChar,
  lastRound,
  onDismissBanner,
  onRecordAttempt,
  onCompleteRound,
  onSkipRound,
  onExitTargetedMode,
  onExitCustomMode,
}: TrainerViewProps) {
  const t = getTranslations(settings.uiLanguage);

  const symbolMap = useMemo(
    () => getSymbolMap(settings.alphabet, true),
    [settings.alphabet],
  );
  const fullCatalog = useMemo(
    () => getSymbolsForAlphabet(settings.alphabet, settings.includeDigits),
    [settings.alphabet, settings.includeDigits],
  );
  const activeSymbols = useMemo(
    () => getActiveSymbols(profile, settings.alphabet, settings.includeDigits),
    [profile, settings.alphabet, settings.includeDigits],
  );

  const [groupIdx, setGroupIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<SlotOutcome[][]>(() =>
    lesson.groups.map((g) => g.chars.map(() => 'pending')),
  );
  const [prevLesson, setPrevLesson] = useState(lesson);
  const [slotErrorCount, setSlotErrorCount] = useState(0);
  const [forceReveal, setForceReveal] = useState(false);
  const [lastMistakePair, setLastMistakePair] = useState<[string, string] | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'error' | 'gentle' | 'info';
    text: string;
  } | null>(null);
  const [streak, setStreak] = useState(0);
  const [speedSpark, setSpeedSpark] = useState<string | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(() => morseAudio.isAudioReady());
  const [activeElementIdx, setActiveElementIdx] = useState<number | null>(null);
  const [isPlayingWord, setIsPlayingWord] = useState(false);

  // Explicit, non-vanishing Guided Intro / Help state
  const [dismissedIntroKey, setDismissedIntroKey] = useState<string | null>(null);
  const [manualHelpOpen, setManualHelpOpen] = useState(false);
  const [previewingChar, setPreviewingChar] = useState<string | null>(null);

  // Keying state (mode === 'key')
  const [keyBuffer, setKeyBuffer] = useState('');
  const [isPressingKey, setIsPressingKey] = useState(false);
  const [pressElapsedMs, setPressElapsedMs] = useState(0);
  const [commitProgress, setCommitProgress] = useState(0);

  if (prevLesson !== lesson) {
    setPrevLesson(lesson);
    setGroupIdx(0);
    setCharIdx(0);
    setOutcomes(lesson.groups.map((g) => g.chars.map(() => 'pending')));
    setSlotErrorCount(0);
    setForceReveal(false);
    setLastMistakePair(null);
    setFeedbackMsg(null);
    setKeyBuffer('');
    setIsPlayingWord(false);
    setActiveElementIdx(null);
  }

  const promptStartRef = useRef<number>(performance.now());
  const roundReactionSumRef = useRef(0);
  const roundTimedCharsRef = useRef(0);
  const roundFirstTryCorrectRef = useRef(0);
  const roundTotalCharsRef = useRef(
    lesson.groups.reduce((s, g) => s + g.chars.length, 0),
  );
  const charIdxRef = useRef(charIdx);
  charIdxRef.current = charIdx;
  const justExitedIntroRef = useRef(false);
  const spaceCycleRef = useRef(0);
  const pendingListenDelayRef = useRef(0);
  const prevActiveModeRef = useRef<TrainingMode>('listen');

  const pressStartRef = useRef<number | null>(null);
  const commitTimerRef = useRef<number | null>(null);
  const commitStartRef = useRef<number | null>(null);
  const sparkTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const groupModes = useMemo(
    () =>
      lesson.groups.map((_, gi) =>
        getGroupMode(
          settings.enabledModes,
          gi,
          profile.roundsCompleted,
          lesson.groups.length,
        ),
      ),
    [lesson.groups, settings.enabledModes, profile.roundsCompleted],
  );
  const activeMode: TrainingMode =
    groupModes[groupIdx] ?? settings.enabledModes[0] ?? 'listen';
  const isWordListenMode =
    activeMode === 'listen' && settings.listenSubMode === 'word';

  const stageBlocks = useMemo(() => {
    const blocks: { mode: TrainingMode; groupIndices: number[] }[] = [];
    for (let gi = 0; gi < lesson.groups.length; gi++) {
      const m = groupModes[gi] ?? activeMode;
      const last = blocks[blocks.length - 1];
      if (last && last.mode === m) {
        last.groupIndices.push(gi);
      } else {
        blocks.push({ mode: m, groupIndices: [gi] });
      }
    }
    return blocks;
  }, [lesson.groups.length, groupModes, activeMode]);

  const totalRoundChars = useMemo(
    () => lesson.groups.reduce((s, g) => s + g.chars.length, 0),
    [lesson.groups],
  );
  const completedRoundChars = useMemo(() => {
    let count = 0;
    for (let gi = 0; gi < groupIdx; gi++) {
      count += lesson.groups[gi]?.chars.length ?? 0;
    }
    return count + charIdx;
  }, [lesson.groups, groupIdx, charIdx]);

  const currentGroup = lesson.groups[groupIdx];
  const expectedChar = currentGroup?.chars[charIdx] ?? lesson.focusChar;
  const expectedSymbol: SymbolDef =
    symbolMap[expectedChar] ?? activeSymbols[0];
  const expectedStats = profile.symbols[expectedSymbol.char];
  const expectedConfidence = expectedStats?.confidence ?? 0;
  const hadError = slotErrorCount > 0;

  const isStarterOnboarding = !lesson.customMode && profile.roundsCompleted === 0;
  const unseenUnlockedSymbols = useMemo(
    () => activeSymbols.filter((s) => (profile.symbols[s.char]?.attempts ?? 0) === 0),
    [activeSymbols, profile.symbols],
  );
  const autoIntroKey = useMemo(() => {
    if (lesson.customMode) return null;
    if (isStarterOnboarding) return `starter-${settings.alphabet}`;
    if (unseenUnlockedSymbols.length > 0) {
      return `unlock-${settings.alphabet}-${unseenUnlockedSymbols[0].char}`;
    }
    return null;
  }, [lesson.customMode, isStarterOnboarding, settings.alphabet, unseenUnlockedSymbols]);

  const showIntro =
    manualHelpOpen || (autoIntroKey !== null && dismissedIntroKey !== autoIntroKey);

  const introSymbols = useMemo(() => {
    if (manualHelpOpen) {
      const seen = new Set<string>();
      const list: SymbolDef[] = [];
      const add = (sym?: SymbolDef) => {
        if (!sym || seen.has(sym.char)) return;
        seen.add(sym.char);
        list.push(sym);
      };
      add(symbolMap[lesson.focusChar]);
      for (const g of lesson.groups) {
        for (const c of g.chars) add(symbolMap[c]);
      }
      for (const s of activeSymbols) add(s);
      return list.slice(0, 6);
    }
    if (isStarterOnboarding) {
      return activeSymbols.slice(0, 4);
    }
    if (unseenUnlockedSymbols.length > 0) {
      return [unseenUnlockedSymbols[0]];
    }
    return activeSymbols.slice(0, 2);
  }, [
    manualHelpOpen,
    isStarterOnboarding,
    unseenUnlockedSymbols,
    activeSymbols,
    lesson.focusChar,
    lesson.groups,
    symbolMap,
  ]);

  const keypadSymbols = useMemo(() => {
    if (!lesson.customMode) return activeSymbols;
    const seen = new Set(activeSymbols.map((s) => s.char));
    const extras: SymbolDef[] = [];
    for (const g of lesson.groups) {
      for (const ch of g.chars) {
        if (!seen.has(ch) && symbolMap[ch]) {
          seen.add(ch);
          extras.push(symbolMap[ch]);
        }
      }
    }
    return [...activeSymbols, ...extras];
  }, [lesson.customMode, lesson.groups, activeSymbols, symbolMap]);

  const prevCharInGroup = charIdx > 0 ? currentGroup?.chars[charIdx - 1] ?? null : null;

  const clearKeyTimers = useCallback(() => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    commitStartRef.current = null;
    setCommitProgress(0);
  }, []);

  // Clean up keyer tone & buffer when switching away from key mode mid-round
  useEffect(() => {
    if (activeMode !== 'key') {
      morseAudio.stopTone();
      pressStartRef.current = null;
      setIsPressingKey(false);
      setPressElapsedMs(0);
      setKeyBuffer('');
      clearKeyTimers();
    }
  }, [activeMode, clearKeyTimers]);

  // Reset imperative round refs/timers whenever lesson object changes
  useEffect(() => {
    clearKeyTimers();
    roundReactionSumRef.current = 0;
    roundTimedCharsRef.current = 0;
    roundFirstTryCorrectRef.current = 0;
    roundTotalCharsRef.current = lesson.groups.reduce((s, g) => s + g.chars.length, 0);
    promptStartRef.current = performance.now();
  }, [lesson, clearKeyTimers]);

  const playIntroPreview = useCallback(
    (char: string) => {
      const sym = symbolMap[char];
      if (!sym) return;
      morseAudio.unlockAudio();
      setAudioUnlocked(true);
      setPreviewingChar(char);
      morseAudio.playCodes(
        [sym.code],
        {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          soundEnabled: settings.soundEnabled,
          leadInMs: 4,
        },
        {
          onSegmentStart: (seg) => setActiveElementIdx(seg.elementIndex),
          onComplete: () => {
            setActiveElementIdx(null);
            setPreviewingChar(null);
          },
        },
      );
    },
    [symbolMap, settings.wpm, settings.toneHz, settings.soundEnabled],
  );

  const handleStartFromIntro = useCallback(() => {
    morseAudio.stopSequence();
    morseAudio.unlockAudio();
    setAudioUnlocked(true);
    setPreviewingChar(null);
    setActiveElementIdx(null);
    setManualHelpOpen(false);
    if (autoIntroKey) {
      setDismissedIntroKey(autoIntroKey);
    }
    justExitedIntroRef.current = true;
    promptStartRef.current = performance.now();
  }, [autoIntroKey]);

  const playSymbolPreview = useCallback(
    (char: string) => {
      const sym = symbolMap[char];
      if (!sym) return;
      morseAudio.unlockAudio();
      setAudioUnlocked(true);
      morseAudio.playCodes(
        [sym.code],
        {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          soundEnabled: settings.soundEnabled,
        },
        {
          onSegmentStart: (seg) => {
            if (char === expectedSymbol.char) {
              setActiveElementIdx(seg.elementIndex);
            }
          },
          onComplete: () => setActiveElementIdx(null),
        },
      );
    },
    [symbolMap, settings.wpm, settings.toneHz, settings.soundEnabled, expectedSymbol.char],
  );

  const playCurrentPrompt = useCallback(
    (forceGesture = false) => {
      if (forceGesture) {
        morseAudio.unlockAudio();
        setAudioUnlocked(true);
      }

      if (!settings.soundEnabled) return;

      if (
        activeMode === 'listen' &&
        settings.listenSubMode === 'word' &&
        currentGroup
      ) {
        const codes = currentGroup.chars.map((c) => symbolMap[c]?.code ?? '.');
        setIsPlayingWord(true);
        morseAudio.playCodes(
          codes,
          {
            wpm: settings.wpm,
            toneHz: settings.toneHz,
            farnsworthPauseMs: settings.farnsworthPauseMs,
            soundEnabled: settings.soundEnabled,
          },
          {
            onSegmentStart: (seg) => {
              if (seg.charIndex === charIdxRef.current) {
                setActiveElementIdx(seg.elementIndex);
              } else {
                setActiveElementIdx(null);
              }
            },
            onComplete: () => {
              setActiveElementIdx(null);
              setIsPlayingWord(false);
            },
          },
        );
        promptStartRef.current = performance.now();
        return;
      }

      morseAudio.playCodes(
        [expectedSymbol.code],
        {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          soundEnabled: settings.soundEnabled,
        },
        {
          onSegmentStart: (seg) => setActiveElementIdx(seg.elementIndex),
          onComplete: () => setActiveElementIdx(null),
        },
      );
      promptStartRef.current = performance.now();
    },
    [
      settings.soundEnabled,
      activeMode,
      settings.listenSubMode,
      settings.wpm,
      settings.toneHz,
      settings.farnsworthPauseMs,
      currentGroup,
      symbolMap,
      expectedSymbol.code,
    ],
  );

  // Auto-play audio in listen mode when slot changes and audio is unlocked (never while intro/help is open)
  useEffect(() => {
    const prevMode = prevActiveModeRef.current;
    prevActiveModeRef.current = activeMode;

    if (showIntro) return;
    if (activeMode !== 'listen') {
      if (prevMode === 'listen') {
        morseAudio.stopSequence();
      }
      setActiveElementIdx(null);
      return;
    }
    if (!audioUnlocked || !settings.soundEnabled) return;

    const extraDelay = pendingListenDelayRef.current;
    pendingListenDelayRef.current = 0;
    const delayMs = justExitedIntroRef.current
      ? 150
      : extraDelay > 0
        ? extraDelay
        : 35;
    justExitedIntroRef.current = false;

    if (settings.listenSubMode === 'word') {
      if (charIdx === 0) {
        const t = window.setTimeout(() => playCurrentPrompt(false), delayMs);
        return () => window.clearTimeout(t);
      }
      return;
    }

    const t = window.setTimeout(() => playCurrentPrompt(false), delayMs);
    return () => window.clearTimeout(t);
  }, [
    showIntro,
    activeMode,
    settings.listenSubMode,
    audioUnlocked,
    settings.soundEnabled,
    groupIdx,
    charIdx,
    lesson,
    playCurrentPrompt,
  ]);

  useEffect(() => {
    return () => {
      morseAudio.stopSequence();
      morseAudio.stopTone();
      clearKeyTimers();
      if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [clearKeyTimers]);

  const triggerSpeedSpark = useCallback(
    (reactionMs: number) => {
      if (
        expectedStats &&
        expectedStats.attempts >= 2 &&
        reactionMs + 150 < expectedStats.emaReactionMs
      ) {
        setSpeedSpark(t.trainer.speedSpark(reactionMs));
        if (sparkTimerRef.current !== null) window.clearTimeout(sparkTimerRef.current);
        sparkTimerRef.current = window.setTimeout(() => {
          setSpeedSpark(null);
        }, 1800);
      }
    },
    [expectedStats, t.trainer],
  );

  const advanceCursor = useCallback(
    (
      wasClean: boolean,
      reactionMs: number,
      preserveAudio = false,
      countSpeed = true,
    ) => {
      if (!preserveAudio) {
        morseAudio.stopSequence();
        setIsPlayingWord(false);
      }
      setActiveElementIdx(null);
      if (countSpeed) {
        roundReactionSumRef.current += reactionMs;
        roundTimedCharsRef.current += 1;
      }
      if (wasClean) {
        roundFirstTryCorrectRef.current += 1;
        setStreak((s) => s + 1);
      }

      setOutcomes((prev) =>
        prev.map((row, gi) =>
          gi === groupIdx
            ? row.map((cell, ci) =>
                ci === charIdx ? (wasClean ? 'clean' : 'corrected') : cell,
              )
            : row,
        ),
      );

      setSlotErrorCount(0);
      setForceReveal(false);
      setLastMistakePair(null);
      setFeedbackMsg(null);
      setKeyBuffer('');
      clearKeyTimers();

      const groupLen = currentGroup?.chars.length ?? 1;
      if (charIdx + 1 < groupLen) {
        setCharIdx((c) => c + 1);
        promptStartRef.current = performance.now();
      } else if (groupIdx + 1 < lesson.groups.length) {
        setGroupIdx((g) => g + 1);
        setCharIdx(0);
        promptStartRef.current = performance.now();
      } else {
        const total = Math.max(1, roundTotalCharsRef.current);
        const timedCount = roundTimedCharsRef.current;
        onCompleteRound({
          total,
          correctFirstTry: roundFirstTryCorrectRef.current,
          avgReactionMs:
            timedCount > 0 ? Math.round(roundReactionSumRef.current / timedCount) : null,
        });
      }
    },
    [groupIdx, charIdx, currentGroup, lesson.groups.length, clearKeyTimers, onCompleteRound],
  );

  const handleAnswerSymbol = useCallback(
    (typedChar: string) => {
      if (!audioUnlocked && (activeMode === 'listen' || activeMode === 'read') && settings.soundEnabled) {
        morseAudio.unlockAudio();
        setAudioUnlocked(true);
      }

      const typedDef = symbolMap[typedChar];

      // In visual reading mode, immediately play the Morse audio of whichever letter was typed (even locked ones)
      if (activeMode === 'read' && typedDef && settings.soundEnabled) {
        const schedule = morseAudio.playCodes([typedDef.code], {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          soundEnabled: true,
          leadInMs: 2,
        });

        if (typedChar === expectedSymbol.char) {
          const groupLen = currentGroup?.chars.length ?? 1;
          const movingToNextGroup = charIdx + 1 >= groupLen;
          const finishingRound = movingToNextGroup && groupIdx + 1 >= lesson.groups.length;
          const nextGroupMode =
            movingToNextGroup && !finishingRound ? groupModes[groupIdx + 1] : null;
          if (finishingRound) {
            pendingListenDelayRef.current = Math.min(
              950,
              Math.max(schedule.totalDurationMs + 180, 380),
            );
          } else if (nextGroupMode === 'listen') {
            pendingListenDelayRef.current = Math.min(900, schedule.totalDurationMs + 160);
          }
        }
      }

      const reactionMs = Math.max(200, Math.round(performance.now() - promptStartRef.current));

      if (typedChar === expectedSymbol.char) {
        if (!hadError) {
          if (!isWordListenMode) {
            triggerSpeedSpark(reactionMs);
          }
          onRecordAttempt({
            expected: expectedSymbol.char,
            actual: typedChar,
            prevChar: prevCharInGroup,
            reactionMs,
            firstTry: true,
            ignoreSpeed: isWordListenMode,
          });
        }
        const groupLen = currentGroup?.chars.length ?? 1;
        const preserveAudio =
          activeMode === 'read' || (isWordListenMode && charIdx + 1 < groupLen);
        advanceCursor(!hadError, reactionMs, preserveAudio, !isWordListenMode);
        return;
      }

      // Wrong answer (gentle anti-frustration progression)
      const nextErrCount = slotErrorCount + 1;
      if (!hadError) {
        setStreak(0);
        onRecordAttempt({
          expected: expectedSymbol.char,
          actual: typedChar,
          prevChar: prevCharInGroup,
          reactionMs,
          firstTry: false,
          ignoreSpeed: isWordListenMode,
        });
      }
      setSlotErrorCount(nextErrCount);
      setForceReveal(true);
      setLastMistakePair([expectedSymbol.char, typedChar]);

      if (nextErrCount >= 2) {
        setFeedbackMsg({
          type: 'gentle',
          text: t.trainer.feedbackGentle(expectedSymbol.display),
        });
      } else {
        setFeedbackMsg({
          type: 'error',
          text: typedDef
            ? t.trainer.feedbackWrongNamed(
                typedDef.display,
                formatCodePretty(typedDef.code),
                activeMode === 'listen',
                expectedSymbol.display,
                formatCodePretty(expectedSymbol.code),
              )
            : t.trainer.feedbackWrongShort(
                expectedSymbol.display,
                formatCodePretty(expectedSymbol.code),
              ),
        });
      }
    },
    [
      audioUnlocked,
      activeMode,
      isWordListenMode,
      settings.soundEnabled,
      settings.wpm,
      settings.toneHz,
      expectedSymbol,
      currentGroup,
      charIdx,
      groupIdx,
      lesson.groups.length,
      groupModes,
      hadError,
      slotErrorCount,
      triggerSpeedSpark,
      onRecordAttempt,
      prevCharInGroup,
      advanceCursor,
      symbolMap,
      t.trainer,
    ],
  );

  const commitKeyBuffer = useCallback(
    (codeOverride?: string, committedByTimeout = false) => {
      const codeToCheck = (codeOverride ?? keyBuffer).trim();
      clearKeyTimers();
      if (!codeToCheck) return;

      const rawElapsed = performance.now() - promptStartRef.current;
      const adjustedElapsed = committedByTimeout
        ? rawElapsed - settings.letterCommitGapMs
        : rawElapsed;
      const reactionMs = Math.max(250, Math.round(adjustedElapsed));
      const matched = codeToSymbol(codeToCheck, fullCatalog);

      if (codeToCheck === expectedSymbol.code) {
        if (!hadError) {
          triggerSpeedSpark(reactionMs);
          onRecordAttempt({
            expected: expectedSymbol.char,
            actual: expectedSymbol.char,
            prevChar: prevCharInGroup,
            reactionMs,
            firstTry: true,
          });
        }
        advanceCursor(!hadError, reactionMs);
        return;
      }

      const nextErrCount = slotErrorCount + 1;
      if (!hadError) {
        setStreak(0);
        onRecordAttempt({
          expected: expectedSymbol.char,
          actual: matched?.char ?? null,
          prevChar: prevCharInGroup,
          reactionMs,
          firstTry: false,
        });
      }

      setSlotErrorCount(nextErrCount);
      setForceReveal(true);
      if (matched) setLastMistakePair([expectedSymbol.char, matched.char]);
      setKeyBuffer('');
      setFeedbackMsg({
        type: nextErrCount >= 2 ? 'gentle' : 'error',
        text:
          nextErrCount >= 2
            ? t.trainer.feedbackKeyGentle(
                expectedSymbol.display,
                formatCodePretty(expectedSymbol.code),
              )
            : matched
              ? t.trainer.feedbackKeyWrongNamed(
                  formatCodePretty(codeToCheck),
                  matched.display,
                  expectedSymbol.display,
                  formatCodePretty(expectedSymbol.code),
                )
              : t.trainer.feedbackKeyUnknown(
                  formatCodePretty(codeToCheck),
                  expectedSymbol.display,
                  formatCodePretty(expectedSymbol.code),
                ),
      });
    },
    [
      keyBuffer,
      clearKeyTimers,
      fullCatalog,
      expectedSymbol,
      hadError,
      slotErrorCount,
      triggerSpeedSpark,
      onRecordAttempt,
      prevCharInGroup,
      advanceCursor,
      settings.letterCommitGapMs,
      t.trainer,
    ],
  );

  const scheduleCommit = useCallback(
    (nextCode: string) => {
      clearKeyTimers();
      if (!nextCode) return;
      commitStartRef.current = performance.now();
      commitTimerRef.current = window.setTimeout(() => {
        commitKeyBuffer(nextCode, true);
      }, settings.letterCommitGapMs);
    },
    [clearKeyTimers, commitKeyBuffer, settings.letterCommitGapMs],
  );

  const appendKeyElement = useCallback(
    (el: '.' | '-', withShortBeep: boolean) => {
      if (keyBuffer.length >= 6) return;
      const nextCode = keyBuffer + el;
      setKeyBuffer(nextCode);
      setFeedbackMsg(null);
      if (withShortBeep && settings.soundEnabled) {
        morseAudio.playCodes([el], {
          wpm: settings.wpm,
          toneHz: settings.toneHz,
          soundEnabled: true,
          leadInMs: 2,
        });
      }
      scheduleCommit(nextCode);
    },
    [keyBuffer, settings.soundEnabled, settings.wpm, settings.toneHz, scheduleCommit],
  );

  const beginDirectKeyPress = useCallback(() => {
    if (pressStartRef.current !== null) return;
    clearKeyTimers();
    morseAudio.unlockAudio();
    setAudioUnlocked(true);
    pressStartRef.current = performance.now();
    setIsPressingKey(true);
    setPressElapsedMs(0);
    morseAudio.startTone(settings.toneHz, settings.soundEnabled);
  }, [clearKeyTimers, settings.toneHz, settings.soundEnabled]);

  const endDirectKeyPress = useCallback(() => {
    if (pressStartRef.current === null) return;
    const elapsed = performance.now() - pressStartRef.current;
    pressStartRef.current = null;
    setIsPressingKey(false);
    setPressElapsedMs(0);
    morseAudio.stopTone();

    const element = classifyPressDuration(elapsed, settings.keyThresholdMs);
    appendKeyElement(element, false);
  }, [settings.keyThresholdMs, appendKeyElement]);

  // Animation loop for live press bar and commit progress bar in key mode
  useEffect(() => {
    if (activeMode !== 'key' || showIntro) return;
    let mounted = true;
    function tick() {
      if (!mounted) return;
      if (pressStartRef.current !== null) {
        setPressElapsedMs(performance.now() - pressStartRef.current);
      }
      if (commitStartRef.current !== null) {
        const p = Math.min(
          1,
          (performance.now() - commitStartRef.current) / settings.letterCommitGapMs,
        );
        setCommitProgress(p);
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      mounted = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [activeMode, showIntro, settings.letterCommitGapMs]);

  // Global keyboard handler
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Calm Intro / Guide keyboard controls: NEVER auto-dismiss on letter keys!
      if (showIntro) {
        if (e.code === 'Enter') {
          e.preventDefault();
          handleStartFromIntro();
          return;
        }
        if (e.code === 'Escape' && manualHelpOpen) {
          e.preventDefault();
          handleStartFromIntro();
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          if (introSymbols.length > 0) {
            const idx = spaceCycleRef.current % introSymbols.length;
            spaceCycleRef.current += 1;
            playIntroPreview(introSymbols[idx].char);
          }
          return;
        }
        const resolved = resolveTypedSymbol(e, settings.alphabet, settings.includeDigits);
        if (resolved && introSymbols.some((s) => s.char === resolved)) {
          e.preventDefault();
          playIntroPreview(resolved);
        }
        return;
      }

      if (activeMode === 'key') {
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) beginDirectKeyPress();
          return;
        }
        if (e.code === 'KeyF' || e.key === '.') {
          e.preventDefault();
          if (!e.repeat) appendKeyElement('.', true);
          return;
        }
        if (e.code === 'KeyJ' || e.key === '-') {
          e.preventDefault();
          if (!e.repeat) appendKeyElement('-', true);
          return;
        }
        if (e.code === 'Enter') {
          e.preventDefault();
          commitKeyBuffer();
          return;
        }
        if (e.code === 'Backspace') {
          e.preventDefault();
          clearKeyTimers();
          setKeyBuffer((prev) => prev.slice(0, -1));
          return;
        }
        if (e.key === '?' || e.code === 'Slash') {
          e.preventDefault();
          setForceReveal(true);
          return;
        }
        return;
      }

      // Listen and Read modes
      if (e.code === 'Space' || e.code === 'Tab') {
        e.preventDefault();
        playCurrentPrompt(true);
        return;
      }

      if (e.code === 'Enter' && activeMode === 'listen' && !audioUnlocked) {
        e.preventDefault();
        playCurrentPrompt(true);
        return;
      }

      if (e.key === '?' || e.code === 'Slash') {
        e.preventDefault();
        setForceReveal(true);
        return;
      }

      const resolved = resolveTypedSymbol(e, settings.alphabet, settings.includeDigits);
      if (resolved) {
        e.preventDefault();
        handleAnswerSymbol(resolved);
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      if (!showIntro && activeMode === 'key' && e.code === 'Space') {
        e.preventDefault();
        endDirectKeyPress();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    showIntro,
    manualHelpOpen,
    introSymbols,
    handleStartFromIntro,
    playIntroPreview,
    activeMode,
    settings.alphabet,
    settings.includeDigits,
    audioUnlocked,
    beginDirectKeyPress,
    endDirectKeyPress,
    appendKeyElement,
    commitKeyBuffer,
    clearKeyTimers,
    playCurrentPrompt,
    handleAnswerSymbol,
  ]);

  const focusDef = symbolMap[lesson.focusChar];
  const focusCues = focusDef
    ? getLocalizedSymbolCues(focusDef, settings.uiLanguage, settings.alphabet)
    : null;
  const localizedCoachBrief = useMemo(
    () => localizeCoachBrief(lesson.coachBrief, symbolMap, settings.uiLanguage, settings.alphabet),
    [lesson.coachBrief, symbolMap, settings.uiLanguage, settings.alphabet],
  );
  const pressRatio = Math.min(1.8, pressElapsedMs / settings.keyThresholdMs);
  const currentlyDash = pressElapsedMs >= settings.keyThresholdMs;

  const activeContrastPair = lastMistakePair ?? lesson.coachBrief.contrastPair ?? null;
  const deltaEntries = lastRound?.deltas
    ? Object.entries(lastRound.deltas)
        .filter(([, d]) => d >= 0.01)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
    : [];

  const showCoachBrief =
    !showIntro &&
    (profile.roundsCompleted > 0 ||
      lesson.customMode ||
      lesson.coachBrief.kind === 'confusion-pair' ||
      lesson.coachBrief.kind === 'recover');

  const modeShortName: Record<TrainingMode, string> = t.trainer.modeShort;

  const introModeInstruction =
    settings.enabledModes.length > 1
      ? t.trainer.introMulti(
          settings.enabledModes.map((m) => modeShortName[m].toLowerCase()).join(' → '),
        )
      : activeMode === 'listen'
        ? t.trainer.introListen
        : activeMode === 'read'
          ? t.trainer.introRead
          : t.trainer.introKey;

  const unlockedBannerDef = unlockedBannerChar ? symbolMap[unlockedBannerChar] : null;
  const unlockedBannerCues = unlockedBannerDef
    ? getLocalizedSymbolCues(unlockedBannerDef, settings.uiLanguage, settings.alphabet)
    : null;

  return (
    <div className="space-y-4">
      {/* Banner when a new symbol was unlocked */}
      {unlockedBannerChar && unlockedBannerDef && unlockedBannerCues && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B2F2BB] bg-[#EBFBEE] px-4 py-3 text-xs text-[#1E232A] dark:border-[#22C55E]/70 dark:bg-[#0D2B1E] dark:text-[#ECFDF5]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-[#2B8A3E] dark:text-[#4ADE80]" />
            <span>
              {t.trainer.unlockBannerTitle}{' '}
              <strong className="font-mono text-sm">
                {unlockedBannerDef.display}
              </strong>{' '}
              ({formatCodePretty(unlockedBannerDef.code)} · «{unlockedBannerCues.chant}»)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playSymbolPreview(unlockedBannerChar)}
              className="rounded-lg bg-[#2B8A3E] px-2.5 py-1 font-medium text-white hover:bg-[#237032] dark:bg-[#16A34A] dark:hover:bg-[#22C55E]"
            >
              {t.trainer.listenBtn}
            </button>
            <button
              type="button"
              onClick={onDismissBanner}
              className="rounded-lg px-2 py-1 text-[#5A6270] hover:bg-black/5 dark:text-[#CBD5E1] dark:hover:bg-white/10"
            >
              {t.trainer.hideBtn}
            </button>
          </div>
        </div>
      )}

      {/* Last short round praise & delta summary (seamless, non-blocking) */}
      {lastRound && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs transition ${
            lastRound.correctFirstTry === lastRound.total
              ? 'border-[#B2F2BB] bg-[#F2FBF4] text-[#1E232A] dark:border-[#22C55E]/65 dark:bg-[#0D2B1E] dark:text-[#ECFDF5]'
              : 'border-[#E6E9EF] bg-white text-[#4B5563] dark:border-[#303D56] dark:bg-[#151B28] dark:text-[#E2E8F0]'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                lastRound.correctFirstTry === lastRound.total
                  ? 'text-[#2B8A3E] dark:text-[#4ADE80]'
                  : 'text-[#3B5BDB] dark:text-[#60A5FA]'
              }`}
            />
            <span>{lastRound.praiseText ?? t.trainer.roundDoneDefault}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="text-[#6B7280] dark:text-[#CBD5E1]">
              {Math.round((lastRound.correctFirstTry / lastRound.total) * 100)}%
              {lastRound.avgReactionMs !== null
                ? ` · ${lastRound.avgReactionMs} ${t.unitMs}`
                : ` · ${t.trainer.noSpeedTimer}`}
            </span>
            {deltaEntries.map(([ch, d]) => (
              <span
                key={ch}
                className="rounded-md bg-[#EBFBEE] px-1.5 py-0.5 font-semibold text-[#2B8A3E] dark:bg-[#143D2B] dark:text-[#6EE7B7]"
              >
                {ch} +{Math.round(d * 100)}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Main workout card */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#33415C] dark:bg-[#151B28]">
        {/* Top meta bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#EEF2FF] px-2.5 py-1 font-medium text-[#3B5BDB] dark:border dark:border-[#3B4F7A] dark:bg-[#1A2744] dark:text-[#BFDBFE]">
              {t.trainer.focusLabel}{' '}
              <strong className="dark:text-white">{focusDef?.display ?? lesson.focusChar}</strong>
              {focusCues && expectedConfidence < 0.8 ? ` · «${focusCues.chant}»` : ''}
            </span>

            {streak >= 3 && (
              <span className="flex items-center gap-1 rounded-lg bg-[#FFF9DB] px-2.5 py-1 font-semibold text-[#D97706] dark:border dark:border-[#F59E0B]/60 dark:bg-[#2D1F0A] dark:text-[#FDE68A]">
                <Flame className="h-3.5 w-3.5" />
                {t.trainer.streakLabel(streak)}
              </span>
            )}

            {speedSpark && (
              <span className="flex items-center gap-1 rounded-lg bg-[#EBFBEE] px-2.5 py-1 font-medium text-[#2B8A3E] dark:border dark:border-[#22C55E]/65 dark:bg-[#0D2B1E] dark:text-[#86EFAC]">
                <Zap className="h-3.5 w-3.5" />
                {speedSpark}
              </span>
            )}

            {lesson.targetedMode && (
              <button
                type="button"
                onClick={onExitTargetedMode}
                className="rounded-lg border border-[#FAD2D2] bg-[#FFF5F5] px-2.5 py-1 font-medium text-[#E03131] hover:bg-[#FFE3E3] dark:border-[#FB7185]/70 dark:bg-[#33131E] dark:text-[#FECDD3]"
              >
                {t.trainer.targetedBadge}
              </button>
            )}

            {lesson.customMode && onExitCustomMode && (
              <button
                type="button"
                onClick={onExitCustomMode}
                className="rounded-lg border border-[#D4DCF5] bg-[#EEF2FF] px-2.5 py-1 font-medium text-[#3B5BDB] hover:bg-[#E0E7FF] dark:border-[#60A5FA]/70 dark:bg-[#1B2E54] dark:text-[#DBEAFE] dark:hover:bg-[#243B6B]"
              >
                {t.trainer.customBadge(lesson.customTitle ?? t.trainer.customFallbackTitle)}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {manualHelpOpen ? (
              <button
                type="button"
                onClick={handleStartFromIntro}
                title={t.trainer.closeGuideTitle}
                className="flex items-center gap-1 rounded-lg border border-[#3B5BDB] bg-[#EEF2FF] px-2.5 py-1 font-medium text-[#3B5BDB] transition hover:bg-[#E0E7FF] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#DBEAFE] dark:hover:bg-[#243B6B]"
              >
                <X className="h-3.5 w-3.5" />
                {t.trainer.closeGuide}
              </button>
            ) : !showIntro ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    morseAudio.stopSequence();
                    setManualHelpOpen(true);
                  }}
                  title={t.trainer.guideBtnTitle}
                  className="flex items-center gap-1 rounded-lg border border-[#E6E9EF] px-2.5 py-1 font-medium text-[#4B5563] hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA] dark:hover:text-[#FFFFFF]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {t.trainer.guideBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setForceReveal((v) => !v)}
                  title={t.trainer.hintBtnTitle}
                  className="flex items-center gap-1 rounded-lg border border-[#E6E9EF] px-2.5 py-1 font-medium text-[#4B5563] hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA] dark:hover:text-[#FFFFFF]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {t.trainer.hintBtn}
                </button>
                <button
                  type="button"
                  onClick={onSkipRound}
                  title={lesson.customMode ? t.trainer.restartCustomTitle : t.trainer.newRoundTitle}
                  className="flex items-center gap-1 rounded-lg border border-[#E6E9EF] px-2.5 py-1 font-medium text-[#4B5563] hover:border-[#CBD5E1] hover:text-[#1E232A] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#E2E8F0] dark:hover:border-[#60A5FA] dark:hover:text-[#FFFFFF]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {lesson.customMode ? t.trainer.restartCustom : t.trainer.newRound}
                </button>
              </>
            ) : null}
          </div>
        </div>

        {/* Live seamless coach brief (shown during active rounds when relevant) */}
        {showCoachBrief && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E8F0] bg-[#F8F9FC] px-3.5 py-2.5 text-xs dark:border-[#2E3B54] dark:bg-[#0D1119]">
            <div className="flex items-start gap-2">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#3B5BDB] dark:text-[#60A5FA]" />
              <div>
                <div className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                  {localizedCoachBrief.headline}
                </div>
                <div className="text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
                  {localizedCoachBrief.tip}
                </div>
              </div>
            </div>

            {activeContrastPair && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
                  {t.trainer.compareLabel}
                </span>
                {activeContrastPair.map((c) => {
                  const d = symbolMap[c];
                  if (!d) return null;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => playSymbolPreview(c)}
                      className="flex items-center gap-1 rounded-lg border border-[#DCE3F8] bg-white px-2 py-1 font-mono text-[11px] font-semibold text-[#1E232A] transition hover:border-[#3B5BDB] hover:text-[#3B5BDB] dark:border-[#3E5075] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
                    >
                      <Play className="h-3 w-3 text-[#3B5BDB] dark:text-[#60A5FA]" />
                      <span>{d.display}</span>
                      <span className="text-[#5A6270] dark:text-[#CBD5E1]">
                        {formatCodePretty(d.code)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Calm, non-vanishing Guided Intro / Help Card */}
        {showIntro ? (
          <div className="rounded-2xl border border-[#CFD9F7] bg-[#F4F7FF] p-5 dark:border-[#3A507A] dark:bg-[#11192B]">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE3F8] bg-white px-3 py-1 text-xs font-semibold text-[#3B5BDB] shadow-sm dark:border-[#425B8C] dark:bg-[#1B2B4B] dark:text-[#BFDBFE]">
                <Sparkles className="h-3.5 w-3.5" />
                {manualHelpOpen
                  ? t.trainer.guideBadge
                  : isStarterOnboarding
                    ? t.trainer.starterBadge
                    : t.trainer.newLetterBadge(introSymbols[0]?.display ?? '')}
              </div>

              <h2 className="mt-3 text-lg font-bold text-[#1E232A] dark:text-[#FFFFFF]">
                {manualHelpOpen
                  ? t.trainer.guideHeading
                  : isStarterOnboarding
                    ? t.trainer.starterHeading
                    : t.trainer.newLetterHeading(introSymbols[0]?.display ?? '')}
              </h2>

              <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-[#4B5563] dark:text-[#E2E8F0]">
                {introModeInstruction}
              </p>
            </div>

            {/* Interactive preview cards — clicking NEVER closes the intro! */}
            <div
              className={`mx-auto mt-5 grid max-w-2xl gap-3 ${
                introSymbols.length === 1
                  ? 'max-w-sm grid-cols-1'
                  : introSymbols.length === 2
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {introSymbols.map((sym) => {
                const isCardActive = previewingChar === sym.char;
                const isSingleDot = sym.code === '.';
                const isSingleDash = sym.code === '-';
                const cues = getLocalizedSymbolCues(sym, settings.uiLanguage, settings.alphabet);
                return (
                  <button
                    key={sym.char}
                    type="button"
                    onClick={() => playIntroPreview(sym.char)}
                    className={`group flex flex-col items-center rounded-2xl border p-4 text-center transition-all ${
                      isCardActive
                        ? 'scale-[1.01] border-[#3B5BDB] bg-white ring-2 ring-[#3B5BDB]/30 dark:border-[#60A5FA] dark:bg-[#1D315C] dark:ring-[#60A5FA]/40 dark:shadow-[0_0_24px_rgba(96,165,250,0.28)]'
                        : 'border-[#D4DCF5] bg-white hover:border-[#3B5BDB] hover:shadow-sm dark:border-[#364769] dark:bg-[#182236] dark:hover:border-[#60A5FA] dark:hover:bg-[#1E2B45]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono text-xs font-medium text-[#6B7280] dark:text-[#CBD5E1]">
                        {isSingleDot
                          ? t.trainer.shortSignal
                          : isSingleDash
                            ? t.trainer.longSignal
                            : sym.callword ?? t.trainer.rhythmLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#3B5BDB] group-hover:bg-[#3B5BDB] group-hover:text-white dark:bg-[#243760] dark:text-[#BFDBFE] dark:group-hover:bg-[#4F75FF] dark:group-hover:text-white">
                        <Play className="h-3 w-3 fill-current" />
                        {t.trainer.previewBtn}
                      </span>
                    </div>

                    <div className="mt-2 font-mono text-4xl font-bold text-[#1E232A] dark:text-[#FFFFFF]">
                      {sym.display}
                    </div>

                    {/* Prominent visual dot/dash capsules */}
                    <div className="mt-3 flex items-center justify-center gap-2">
                      {[...sym.code].map((el, idx) => {
                        const isElActive = isCardActive && activeElementIdx === idx;
                        return (
                          <span
                            key={idx}
                            className={`inline-block h-3.5 rounded-full transition-all duration-100 ${
                              el === '-' ? 'w-11' : 'w-3.5'
                            } ${
                              isElActive
                                ? 'scale-110 bg-[#3B5BDB] shadow-[0_0_12px_rgba(59,91,219,0.5)] dark:bg-[#60A5FA] dark:shadow-[0_0_16px_rgba(96,165,250,0.85)]'
                                : 'bg-[#1E232A] dark:bg-[#F8FAFC]'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="mt-2.5 font-mono text-xs font-semibold text-[#3B5BDB] dark:text-[#93C5FD]">
                      «{cues.chant}»
                    </div>

                    {cues.subBadge && (
                      <div className="mt-1 text-[11px] text-[#6B7280] dark:text-[#CBD5E1]">
                        {cues.subBadge}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Compact 3-point course mechanics summary when onboarding or viewing help */}
            {(isStarterOnboarding || manualHelpOpen) && (
              <div className="mx-auto mt-4 grid max-w-2xl gap-2 text-left text-[11px] sm:grid-cols-3">
                <div className="rounded-xl border border-[#DCE3F8] bg-white/80 p-2.5 dark:border-[#2E3E5E] dark:bg-[#151F33]">
                  <div className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                    {t.trainer.mech1Title}
                  </div>
                  <div className="mt-0.5 text-[#5A6270] dark:text-[#CBD5E1]">
                    {t.trainer.mech1Desc}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE3F8] bg-white/80 p-2.5 dark:border-[#2E3E5E] dark:bg-[#151F33]">
                  <div className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                    {t.trainer.mech2Title}
                  </div>
                  <div className="mt-0.5 text-[#5A6270] dark:text-[#CBD5E1]">
                    {t.trainer.mech2Desc}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DCE3F8] bg-white/80 p-2.5 dark:border-[#2E3E5E] dark:bg-[#151F33]">
                  <div className="font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                    {t.trainer.mech3Title}
                  </div>
                  <div className="mt-0.5 text-[#5A6270] dark:text-[#CBD5E1]">
                    {t.trainer.mech3Desc}
                  </div>
                </div>
              </div>
            )}

            {/* Single unmistakable primary action button */}
            <div className="mt-6 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleStartFromIntro}
                className="flex items-center gap-2 rounded-xl bg-[#3B5BDB] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#2F4AC4] active:scale-[0.99] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF] dark:shadow-[0_0_24px_rgba(79,117,255,0.4)]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {manualHelpOpen ? t.trainer.backToTraining : t.trainer.startTraining}
                </span>
                <span className="ml-1 rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px]">
                  Enter
                </span>
              </button>
              <span className="text-xs text-[#6B7280] dark:text-[#CBD5E1]">
                {t.trainer.introFooterPre} <kbd>{t.keySpace}</kbd> {t.trainer.introFooterPost}
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Audio unlock prompt for listen mode (if user reloaded mid-course without gesture) */}
            {activeMode === 'listen' && settings.soundEnabled && !audioUnlocked && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#3B5BDB]/40 bg-[#EEF2FF] px-4 py-3 text-xs dark:border-[#60A5FA]/70 dark:bg-[#1B2E54]">
                <span className="font-medium text-[#1E232A] dark:text-[#FFFFFF]">
                  {t.trainer.audioUnlockBanner}
                </span>
                <button
                  type="button"
                  onClick={() => playCurrentPrompt(true)}
                  className="flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] px-3.5 py-2 font-semibold text-white hover:bg-[#2F4AC4] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {t.trainer.enableSound}
                </button>
              </div>
            )}

            {/* Crystal-clear Current Action Header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                {activeMode === 'listen' ? (
                  <>
                    <Volume2 className="h-4 w-4 text-[#3B5BDB] dark:text-[#60A5FA]" />
                    <span>
                      {isWordListenMode
                        ? t.trainer.actionListenWord
                        : t.trainer.actionListenSingle}
                    </span>
                  </>
                ) : activeMode === 'read' ? (
                  <>
                    <Eye className="h-4 w-4 text-[#3B5BDB] dark:text-[#60A5FA]" />
                    <span>{t.trainer.actionRead}</span>
                  </>
                ) : (
                  <>
                    <Radio className="h-4 w-4 text-[#3B5BDB] dark:text-[#60A5FA]" />
                    <span>
                      {t.trainer.actionKeyPre}{' '}
                      <span className="mx-0.5 inline-block rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[#3B5BDB] dark:bg-[#1E3461] dark:text-[#93C5FD]">
                        {expectedSymbol.display}
                      </span>{' '}
                      {t.trainer.actionKeyPost}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => playCurrentPrompt(true)}
                className="flex items-center gap-1.5 rounded-lg border border-[#CFD9F7] bg-[#EEF2FF] px-3 py-1.5 text-xs font-semibold text-[#3B5BDB] transition hover:bg-[#E0E7FF] dark:border-[#4B68A1] dark:bg-[#1C2D52] dark:text-[#DBEAFE] dark:hover:bg-[#253B6B]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>
                  {activeMode === 'listen'
                    ? isWordListenMode
                      ? t.trainer.replayGroup
                      : t.trainer.replaySignal
                    : activeMode === 'read'
                      ? t.trainer.soundHint
                      : t.trainer.listenSample}
                </span>
                {activeMode !== 'key' && <kbd className="ml-0.5">{t.keySpace}</kbd>}
              </button>
            </div>

            {/* Adaptive Rhythm Strip */}
            <div className="mb-4">
              <RhythmStrip
                uiLanguage={settings.uiLanguage}
                alphabet={settings.alphabet}
                symbol={expectedSymbol}
                confidence={expectedConfidence}
                hintMode={settings.hintMode}
                forceReveal={forceReveal}
                activeElementIndex={activeElementIdx}
                onRevealOnce={() => setForceReveal(true)}
                onReplay={() => playCurrentPrompt(true)}
              />
            </div>

            {/* Level progress bar */}
            <div className="mb-3 flex items-center gap-3 text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E6E9EF] dark:bg-[#232D42]">
                <div
                  className="h-full rounded-full bg-[#3B5BDB] transition-all duration-150 dark:bg-[#60A5FA]"
                  style={{
                    width: `${Math.round(
                      (completedRoundChars / Math.max(1, totalRoundChars)) * 100,
                    )}%`,
                  }}
                />
              </div>
              <span className="font-mono font-semibold tabular-nums">
                {completedRoundChars} / {totalRoundChars}
              </span>
            </div>

            {/* Stage-grouped prompt track (6 groups across checked modalities) */}
            <div className="flex flex-wrap items-stretch justify-center gap-3 rounded-xl border border-[#E6E9EF] bg-[#F8F9FA] p-4 dark:border-[#2C3850] dark:bg-[#0D1119]">
              {stageBlocks.map((block, bi) => {
                const isStageActive = block.groupIndices.includes(groupIdx);
                const isStageDone =
                  block.groupIndices[block.groupIndices.length - 1] < groupIdx;
                const StageIcon =
                  block.mode === 'listen'
                    ? Ear
                    : block.mode === 'read'
                      ? Eye
                      : Radio;

                return (
                  <div
                    key={`${bi}-${block.mode}`}
                    className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-2.5 transition ${
                      isStageActive
                        ? 'border-[#CFD9F7] bg-white shadow-sm dark:border-[#4A6494] dark:bg-[#172033]'
                        : isStageDone
                          ? 'border-[#D3F0D9] bg-[#F7FDF8] opacity-90 dark:border-[#1E4D3B] dark:bg-[#0F1F18]'
                          : 'border-[#E6E9EF]/80 bg-white/60 opacity-80 dark:border-[#263248] dark:bg-[#121825]'
                    }`}
                  >
                    {stageBlocks.length > 1 && (
                      <div
                        className={`flex items-center gap-1 text-[11px] font-semibold ${
                          isStageActive
                            ? 'text-[#3B5BDB] dark:text-[#93C5FD]'
                            : isStageDone
                              ? 'text-[#2B8A3E] dark:text-[#4ADE80]'
                              : 'text-[#6B7280] dark:text-[#94A3B8]'
                        }`}
                      >
                        {isStageDone ? (
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        ) : (
                          <StageIcon className="h-3 w-3" />
                        )}
                        <span>{modeShortName[block.mode]}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                      {block.groupIndices.map((gi) => {
                        const group = lesson.groups[gi];
                        const isCurrentGroup = gi === groupIdx;
                        const gMode = block.mode;

                        return (
                          <div
                            key={`${gi}-${group.text}`}
                            className={`flex items-center gap-1 rounded-lg px-1 py-0.5 ${
                              isCurrentGroup && block.groupIndices.length > 1
                                ? 'bg-[#EEF2FF]/70 dark:bg-[#1E2E4E]/75'
                                : ''
                            }`}
                          >
                            {group.chars.map((ch, ci) => {
                              const sym = symbolMap[ch];
                              const status = outcomes[gi]?.[ci] ?? 'pending';
                              const isCurrentSlot = isCurrentGroup && ci === charIdx;
                              const isRevealed =
                                gi < groupIdx || (isCurrentGroup && ci < charIdx);

                              if (gMode === 'read') {
                                return (
                                  <div
                                    key={ci}
                                    className={`flex min-w-[42px] flex-col items-center rounded-lg border px-1.5 py-1 transition-colors duration-75 ${
                                      isCurrentSlot
                                        ? 'border-[#3B5BDB] bg-[#EEF2FF] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1C2E54] dark:ring-[#60A5FA]/40'
                                        : status === 'clean'
                                          ? 'border-[#B2F2BB] bg-[#EBFBEE] dark:border-[#22C55E]/75 dark:bg-[#0D2B1E]'
                                          : status === 'corrected'
                                            ? 'border-[#FDE3BE] bg-[#FFF9ED] dark:border-[#F59E0B]/75 dark:bg-[#2D1F0A]'
                                            : 'border-[#DCE1EA] bg-white dark:border-[#32405B] dark:bg-[#161F30]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-0.5 py-0.5">
                                      {[...(sym?.code ?? '.')].map((el, k) => (
                                        <span
                                          key={k}
                                          className={`inline-block h-1.5 rounded-full ${
                                            el === '-' ? 'w-3.5' : 'w-1.5'
                                          } ${
                                            isCurrentSlot
                                              ? 'bg-[#3B5BDB] dark:bg-[#93C5FD]'
                                              : 'bg-[#1E232A] dark:bg-[#F8FAFC]'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                    <span
                                      className={`font-mono text-xs font-bold ${
                                        isRevealed
                                          ? 'text-[#1E232A] dark:text-[#FFFFFF]'
                                          : isCurrentSlot
                                            ? 'animate-caret text-[#3B5BDB] dark:text-[#93C5FD]'
                                            : 'text-[#9CA3AF] dark:text-[#94A3B8]'
                                      }`}
                                    >
                                      {isRevealed ? ch : isCurrentSlot ? '?' : '·'}
                                    </span>
                                  </div>
                                );
                              }

                              if (gMode === 'key') {
                                return (
                                  <div
                                    key={ci}
                                    className={`flex h-10 w-8 items-center justify-center rounded-lg border font-mono text-base font-bold transition-colors duration-75 ${
                                      isCurrentSlot
                                        ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1C2E54] dark:text-[#FFFFFF] dark:ring-[#60A5FA]/40'
                                        : status === 'clean'
                                          ? 'border-[#B2F2BB] bg-[#EBFBEE] text-[#2B8A3E] dark:border-[#22C55E]/75 dark:bg-[#0D2B1E] dark:text-[#86EFAC]'
                                          : status === 'corrected'
                                            ? 'border-[#FDE3BE] bg-[#FFF9ED] text-[#E67700] dark:border-[#F59E0B]/75 dark:bg-[#2D1F0A] dark:text-[#FDE68A]'
                                            : 'border-[#DCE1EA] bg-white text-[#4B5563] dark:border-[#32405B] dark:bg-[#161F30] dark:text-[#CBD5E1]'
                                    }`}
                                  >
                                    {ch}
                                  </div>
                                );
                              }

                              // Listen mode
                              return (
                                <div
                                  key={ci}
                                  className={`flex h-10 w-8 items-center justify-center rounded-lg border font-mono text-base font-bold transition-colors duration-75 ${
                                    isCurrentSlot
                                      ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] ring-2 ring-[#3B5BDB]/25 dark:border-[#60A5FA] dark:bg-[#1C2E54] dark:text-[#FFFFFF] dark:ring-[#60A5FA]/40'
                                      : status === 'clean'
                                        ? 'border-[#B2F2BB] bg-[#EBFBEE] text-[#2B8A3E] dark:border-[#22C55E]/75 dark:bg-[#0D2B1E] dark:text-[#86EFAC]'
                                        : status === 'corrected'
                                          ? 'border-[#FDE3BE] bg-[#FFF9ED] text-[#E67700] dark:border-[#F59E0B]/75 dark:bg-[#2D1F0A] dark:text-[#FDE68A]'
                                          : 'border-[#DCE1EA] bg-white text-[#9CA3AF] dark:border-[#32405B] dark:bg-[#161F30] dark:text-[#94A3B8]'
                                  }`}
                                >
                                  {isRevealed ? ch : isCurrentSlot ? (isPlayingWord ? '♪' : '?') : '·'}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Feedback line */}
            <div className="mt-3 flex min-h-[28px] items-center justify-center text-xs">
              {feedbackMsg ? (
                <span
                  className={`rounded-lg px-3 py-1 font-medium ${
                    feedbackMsg.type === 'gentle'
                      ? 'bg-[#FFF9DB] text-[#B45309] dark:border dark:border-[#F59E0B]/70 dark:bg-[#2D1F0A] dark:text-[#FDE68A]'
                      : 'bg-[#FFF5F5] text-[#E03131] dark:border dark:border-[#FB7185]/70 dark:bg-[#33131E] dark:text-[#FECDD3]'
                  }`}
                >
                  {feedbackMsg.text}
                </span>
              ) : activeMode === 'listen' ? (
                <span className="text-[#5A6270] dark:text-[#CBD5E1]">
                  {t.trainer.idleListen}
                </span>
              ) : activeMode === 'read' ? (
                <span className="text-[#5A6270] dark:text-[#CBD5E1]">
                  {t.trainer.idleReadPre} <kbd>{t.keySpace}</kbd> {t.trainer.idleReadPost}
                </span>
              ) : (
                <span className="text-[#5A6270] dark:text-[#CBD5E1]">
                  {t.trainer.idleKeyPre} <kbd>{t.keySpace}</kbd> {t.trainer.idleKeyMid}{' '}
                  <kbd>F</kbd> / <kbd>J</kbd>
                  {t.trainer.idleKeyPost}
                </span>
              )}
            </div>

            {/* Mode-specific controls below prompt */}
            {activeMode === 'key' ? (
              <div className="mt-4 space-y-4 rounded-xl border border-[#E6E9EF] bg-[#F8F9FA] p-4 dark:border-[#2C3850] dark:bg-[#0D1119]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#4B5563] dark:text-[#CBD5E1]">
                      {t.trainer.yourRhythm}
                    </span>
                    <div className="flex min-h-[36px] min-w-[140px] items-center gap-1.5 rounded-lg border border-[#DCE1EA] bg-white px-3 py-1.5 dark:border-[#3A4866] dark:bg-[#151B28]">
                      {keyBuffer.length === 0 ? (
                        <span className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                          {t.trainer.waitingSignal}
                        </span>
                      ) : (
                        [...keyBuffer].map((el, i) => (
                          <span
                            key={i}
                            className={`inline-block h-2.5 rounded-full bg-[#3B5BDB] dark:bg-[#60A5FA] ${
                              el === '-' ? 'w-7' : 'w-2.5'
                            }`}
                          />
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearKeyTimers();
                        setKeyBuffer((p) => p.slice(0, -1));
                      }}
                      disabled={!keyBuffer}
                      className="flex items-center gap-1 rounded-lg border border-[#E6E9EF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B5563] disabled:opacity-40 dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F8FAFC]"
                    >
                      <Delete className="h-3.5 w-3.5" />
                      {t.trainer.erase}
                    </button>
                    <button
                      type="button"
                      onClick={() => commitKeyBuffer()}
                      disabled={!keyBuffer}
                      className="flex items-center gap-1 rounded-lg bg-[#3B5BDB] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40 dark:bg-[#4F75FF]"
                    >
                      {t.trainer.submitKey}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
                      <span>{t.trainer.keyPressDuration}</span>
                      <span className="font-mono">
                        {isPressingKey
                          ? `${Math.round(pressElapsedMs)} ${t.unitMs} → ${currentlyDash ? t.trainer.keyDash : t.trainer.keyDot}`
                          : t.trainer.keyThreshold(settings.keyThresholdMs)}
                      </span>
                    </div>
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-[#E6E9EF] dark:bg-[#232D42]">
                      <div
                        className="absolute bottom-0 top-0 z-10 w-0.5 bg-[#1E232A]/60 dark:bg-white/80"
                        style={{ left: `${(1 / 1.8) * 100}%` }}
                      />
                      <div
                        className={`h-full transition-colors ${
                          currentlyDash ? 'bg-[#4F75FF]' : 'bg-[#34D399]'
                        }`}
                        style={{ width: `${Math.min(100, (pressRatio / 1.8) * 100)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
                      <span>{t.trainer.autoCommitPause}</span>
                      <span className="font-mono">
                        {settings.letterCommitGapMs} {t.unitMs}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#E6E9EF] dark:bg-[#232D42]">
                      <div
                        className="h-full bg-[#FBBF24]"
                        style={{ width: `${Math.round(commitProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onMouseDown={beginDirectKeyPress}
                    onMouseUp={endDirectKeyPress}
                    onMouseLeave={endDirectKeyPress}
                    onTouchStart={(e) => {
                      e.preventDefault();
                      beginDirectKeyPress();
                    }}
                    onTouchEnd={(e) => {
                      e.preventDefault();
                      endDirectKeyPress();
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-3.5 text-sm font-semibold transition select-none sm:col-span-1 ${
                      isPressingKey
                        ? 'scale-[0.99] border-[#60A5FA] bg-[#4F75FF] text-white shadow-[0_0_20px_rgba(79,117,255,0.5)]'
                        : 'border-[#CFD9F7] bg-white text-[#1E232A] hover:border-[#3B5BDB] dark:border-[#3F5175] dark:bg-[#1C2436] dark:text-[#FFFFFF] dark:hover:border-[#60A5FA]'
                    }`}
                  >
                    <Radio className="h-4 w-4" />
                    <span>{t.trainer.straightKeyBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => appendKeyElement('.', true)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] bg-white py-3.5 text-sm font-semibold text-[#1E232A] transition hover:border-[#3B5BDB] active:scale-[0.99] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#FFFFFF] dark:hover:border-[#60A5FA]"
                  >
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-current" />
                    <span>{t.trainer.dotBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => appendKeyElement('-', true)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] bg-white py-3.5 text-sm font-semibold text-[#1E232A] transition hover:border-[#3B5BDB] active:scale-[0.99] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#FFFFFF] dark:hover:border-[#60A5FA]"
                  >
                    <span className="inline-block h-2.5 w-7 rounded-full bg-current" />
                    <span>{t.trainer.dashBtn}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5">
                <div className="mb-2.5 text-center text-xs text-[#5A6270] dark:text-[#CBD5E1]">
                  {lesson.customMode ? t.trainer.keypadCustomHint : t.trainer.keypadRegularHint}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {keypadSymbols.map((sym) => {
                    const qwertyHint =
                      settings.alphabet === 'ru' && sym.category === 'letter'
                        ? getRuQwertyHint(sym.char)
                        : null;
                    const symConf = profile.symbols[sym.char]?.confidence ?? 0;
                    const showButtonHint =
                      settings.hintMode === 'always' ||
                      forceReveal ||
                      (settings.hintMode === 'adaptive' && symConf < 0.35);

                    return (
                      <button
                        key={sym.char}
                        type="button"
                        onClick={() => handleAnswerSymbol(sym.char)}
                        className="group relative flex min-h-[48px] min-w-[54px] flex-col items-center justify-center gap-1 rounded-xl border border-[#D8DFE9] bg-[#F8F9FA] px-3 py-2 font-mono text-base font-bold text-[#1E232A] transition-colors duration-75 hover:border-[#3B5BDB] hover:bg-[#EEF2FF] active:scale-95 dark:border-[#3D4D6E] dark:bg-[#1C2538] dark:text-[#FFFFFF] dark:hover:border-[#60A5FA] dark:hover:bg-[#243456]"
                      >
                        <span className="leading-none">{sym.display}</span>
                        {showButtonHint && (
                          <span className="flex items-center gap-0.5">
                            {[...sym.code].map((el, i) => (
                              <span
                                key={i}
                                className={`inline-block h-1.5 rounded-full bg-[#3B5BDB] dark:bg-[#93C5FD] ${
                                  el === '-' ? 'w-3.5' : 'w-1.5'
                                }`}
                              />
                            ))}
                          </span>
                        )}
                        {qwertyHint && (
                          <span className="text-[9px] font-normal leading-none text-[#6B7280] group-hover:text-[#3B5BDB] dark:text-[#94A3B8] dark:group-hover:text-[#BFDBFE]">
                            {qwertyHint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
