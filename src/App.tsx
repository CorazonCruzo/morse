import { useCallback, useEffect, useRef, useState } from 'react';
import { AlphabetBar } from './components/AlphabetBar';
import { HeaderBar } from './components/HeaderBar';
import { ModeSelector } from './components/ModeSelector';
import { RadioView } from './components/RadioView';
import { ReferenceView } from './components/ReferenceView';
import { StatsView } from './components/StatsView';
import { StudioView } from './components/StudioView';
import { type RoundSummary, TrainerView } from './components/TrainerView';
import { buildCustomLessonPlan } from './data/alphabets';
import {
  CONFIDENCE_UNLOCK_THRESHOLD,
  createInitialProfile,
  ensureDigitsUnlockedFirst,
  evaluateRoundAndUnlock,
  generateLesson,
  loadAppState,
  normalizeEnabledModes,
  recordAttempt,
  saveAppState,
  unlockUpTo,
} from './engine/adaptive';
import { morseAudio } from './engine/audio';
import type {
  AppTab,
  LessonPlan,
  MorseAppState,
  ProgressProfile,
  TrainingMode,
  UserSettings,
} from './types/morse';
import { useResolvedDark } from './utils/theme';

function takeConfidenceSnapshot(profile: ProgressProfile): Record<string, number> {
  const snap: Record<string, number> = {};
  for (const [ch, st] of Object.entries(profile.symbols)) {
    snap[ch] = st.confidence;
  }
  return snap;
}

function pickPraiseMessage(params: {
  unlockedChar: string | null;
  newlyMastered: string[];
  topDeltaChar: string | null;
  topDeltaVal: number;
  accuracyRatio: number;
  roundsCompleted: number;
}): string {
  const { unlockedChar, newlyMastered, topDeltaChar, topDeltaVal, accuracyRatio, roundsCompleted } =
    params;

  if (unlockedChar) {
    return `Уверенный шаг вперёд — открылся новый знак ${unlockedChar}. Все прежние уже держатся на автопилоте.`;
  }
  if (newlyMastered.length > 0) {
    return `Отлично! Знак ${newlyMastered[0]} перешёл в зелёную зону (≥ 80%) и больше не требует подсказок.`;
  }
  if (topDeltaChar && topDeltaVal >= 0.1) {
    return `Отличный сдвиг по знаку ${topDeltaChar} (+${Math.round(topDeltaVal * 100)}%) — ухо явно схватило его ритм.`;
  }
  if (accuracyRatio >= 0.99) {
    const cleanVariants = [
      'Чистый эфир — ни единой запинки за весь раунд!',
      '100% попадание: руки и слух сработали синхронно.',
      'Безошибочный короткий сет — именно так строится мышечная память.',
    ];
    return cleanVariants[roundsCompleted % cleanVariants.length];
  }
  if (accuracyRatio >= 0.8) {
    return 'Хороший темп и спокойная точность — движемся прямо к следующему знаку.';
  }
  return 'Непростая связка — следующий короткий раунд уже подстроен, чтобы пройти её мягче.';
}

export default function App() {
  const [state, setState] = useState<MorseAppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<AppTab>('train');
  const [targetedWeakOnly, setTargetedWeakOnly] = useState(false);
  const [customPracticeText, setCustomPracticeText] = useState<string | null>(null);
  const [unlockedBannerChar, setUnlockedBannerChar] = useState<string | null>(null);
  const [lastRound, setLastRound] = useState<RoundSummary | null>(null);

  // Pre-warm Web Audio on first user interaction anywhere in the window
  useEffect(() => {
    const unlock = () => {
      morseAudio.unlockAudio();
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const [lesson, setLesson] = useState<LessonPlan>(() =>
    generateLesson(
      state.profiles[state.settings.alphabet],
      state.settings.alphabet,
      state.settings.includeDigits,
      { targetedWeakOnly: false },
    ),
  );

  const roundStartSnapshotRef = useRef<Record<string, number>>(
    takeConfidenceSnapshot(state.profiles[state.settings.alphabet]),
  );

  const isDark = useResolvedDark(state.settings.themeMode);

  // Persist state to localStorage
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const stateRef = useRef(state);
  stateRef.current = state;

  const currentAlphabet = state.settings.alphabet;
  const currentProfile = state.profiles[currentAlphabet];

  const handleUpdateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => {
      const nextSettings: UserSettings = { ...prev.settings, ...patch };
      let nextProfiles = prev.profiles;

      if (patch.includeDigits && !prev.settings.includeDigits) {
        nextProfiles = {
          ...prev.profiles,
          [nextSettings.alphabet]: ensureDigitsUnlockedFirst(
            prev.profiles[nextSettings.alphabet],
          ),
        };
      }

      const nextState: MorseAppState = {
        ...prev,
        settings: nextSettings,
        profiles: nextProfiles,
      };

      const needsNewLesson =
        (patch.alphabet && patch.alphabet !== prev.settings.alphabet) ||
        (patch.includeDigits !== undefined && patch.includeDigits !== prev.settings.includeDigits);

      if (needsNewLesson) {
        setCustomPracticeText(null);
        setTargetedWeakOnly(false);
        setUnlockedBannerChar(null);
        setLastRound(null);
        const targetProf = nextState.profiles[nextSettings.alphabet];
        roundStartSnapshotRef.current = takeConfidenceSnapshot(targetProf);
        setLesson(
          generateLesson(
            targetProf,
            nextSettings.alphabet,
            nextSettings.includeDigits,
            { targetedWeakOnly: false },
          ),
        );
      }

      return nextState;
    });
  }, []);

  const handleRecordAttempt = useCallback(
    (params: {
      expected: string;
      actual: string | null;
      prevChar: string | null;
      reactionMs: number;
      firstTry: boolean;
      ignoreSpeed?: boolean;
    }) => {
      setState((prev) => {
        const alpha = prev.settings.alphabet;
        const nextProf = recordAttempt(prev.profiles[alpha], params);
        return {
          ...prev,
          profiles: {
            ...prev.profiles,
            [alpha]: nextProf,
          },
        };
      });
    },
    [],
  );

  const handleCompleteRound = useCallback(
    (summary: RoundSummary) => {
      if (customPracticeText !== null) {
        const s = stateRef.current;
        if (summary.correctFirstTry / Math.max(1, summary.total) >= 0.85) {
          morseAudio.playRewardChime('clean-round', s.settings.soundEnabled);
        }
        setLastRound({
          ...summary,
          praiseText:
            'Фраза пройдена! Можете закрепить её ещё раз или нажать «Свой текст ×» для возврата к курсу.',
        });
        const rebuilt = buildCustomLessonPlan(customPracticeText, s.settings.alphabet);
        if (rebuilt) {
          setLesson({ ...rebuilt.plan });
        }
        return;
      }

      setState((prev) => {
        const alpha = prev.settings.alphabet;
        const currentProf = prev.profiles[alpha];
        const snap = roundStartSnapshotRef.current;

        const deltas: Record<string, number> = {};
        const newlyMastered: string[] = [];
        let topDeltaChar: string | null = null;
        let topDeltaVal = 0;

        for (const [ch, st] of Object.entries(currentProf.symbols)) {
          if (!st.unlocked) continue;
          const before = snap[ch] ?? 0;
          const diff = Number((st.confidence - before).toFixed(3));
          if (diff >= 0.01) {
            deltas[ch] = diff;
            if (diff > topDeltaVal) {
              topDeltaVal = diff;
              topDeltaChar = ch;
            }
          }
          if (before < CONFIDENCE_UNLOCK_THRESHOLD && st.confidence >= CONFIDENCE_UNLOCK_THRESHOLD) {
            newlyMastered.push(ch);
          }
        }

        const { profile: evaluated, unlockedChar } = evaluateRoundAndUnlock(
          currentProf,
          alpha,
          prev.settings.includeDigits,
        );

        if (unlockedChar) {
          setUnlockedBannerChar(unlockedChar);
          morseAudio.playRewardChime('unlock', prev.settings.soundEnabled);
        } else if (summary.correctFirstTry / Math.max(1, summary.total) >= 0.85) {
          morseAudio.playRewardChime('clean-round', prev.settings.soundEnabled);
        }

        const praiseText = pickPraiseMessage({
          unlockedChar,
          newlyMastered,
          topDeltaChar,
          topDeltaVal,
          accuracyRatio: summary.correctFirstTry / Math.max(1, summary.total),
          roundsCompleted: evaluated.roundsCompleted,
        });

        setLastRound({
          ...summary,
          deltas,
          praiseText,
          unlockedChar,
        });

        roundStartSnapshotRef.current = takeConfidenceSnapshot(evaluated);

        const nextLesson = generateLesson(
          evaluated,
          alpha,
          prev.settings.includeDigits,
          { targetedWeakOnly },
        );
        setLesson(nextLesson);

        return {
          ...prev,
          profiles: {
            ...prev.profiles,
            [alpha]: evaluated,
          },
        };
      });
    },
    [targetedWeakOnly, customPracticeText],
  );

  const handleSkipRound = useCallback(() => {
    const s = stateRef.current;
    if (customPracticeText !== null) {
      const rebuilt = buildCustomLessonPlan(customPracticeText, s.settings.alphabet);
      if (rebuilt) {
        setLesson({ ...rebuilt.plan });
        return;
      }
    }
    const prof = s.profiles[s.settings.alphabet];
    roundStartSnapshotRef.current = takeConfidenceSnapshot(prof);
    setLesson(
      generateLesson(
        prof,
        s.settings.alphabet,
        s.settings.includeDigits,
        { targetedWeakOnly },
      ),
    );
  }, [targetedWeakOnly, customPracticeText]);

  const handleStartCustomPractice = useCallback((rawText: string) => {
    const cur = stateRef.current;
    const built = buildCustomLessonPlan(rawText, cur.settings.alphabet);
    if (!built) return;

    const nextAlphabet = built.alphabet;
    const nextDigits = cur.settings.includeDigits || built.hasDigits;
    if (
      nextAlphabet !== cur.settings.alphabet ||
      nextDigits !== cur.settings.includeDigits
    ) {
      setState((prev) => {
        const nextProfiles =
          nextDigits && !prev.settings.includeDigits
            ? {
                ...prev.profiles,
                [nextAlphabet]: ensureDigitsUnlockedFirst(prev.profiles[nextAlphabet]),
              }
            : prev.profiles;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            alphabet: nextAlphabet,
            includeDigits: nextDigits,
          },
          profiles: nextProfiles,
        };
      });
    }

    setCustomPracticeText(rawText);
    setTargetedWeakOnly(false);
    setUnlockedBannerChar(null);
    setLastRound(null);
    setLesson(built.plan);
    setActiveTab('train');
  }, []);

  const handleExitCustomMode = useCallback(() => {
    setCustomPracticeText(null);
    setLastRound(null);
    const s = stateRef.current;
    const prof = s.profiles[s.settings.alphabet];
    roundStartSnapshotRef.current = takeConfidenceSnapshot(prof);
    setLesson(
      generateLesson(
        prof,
        s.settings.alphabet,
        s.settings.includeDigits,
        { targetedWeakOnly: false },
      ),
    );
  }, []);

  const handleTabChange = useCallback((tab: AppTab) => {
    morseAudio.stopSequence();
    morseAudio.stopTone();
    setActiveTab(tab);
  }, []);

  const handleSetFocus = useCallback((char: string) => {
    setCustomPracticeText(null);
    setState((prev) => {
      const alpha = prev.settings.alphabet;
      const updatedProfile = {
        ...prev.profiles[alpha],
        focusChar: char,
      };
      roundStartSnapshotRef.current = takeConfidenceSnapshot(updatedProfile);
      setLesson(
        generateLesson(updatedProfile, alpha, prev.settings.includeDigits, {
          targetedWeakOnly: false,
        }),
      );
      setTargetedWeakOnly(false);
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [alpha]: updatedProfile,
        },
      };
    });
    setActiveTab('train');
  }, []);

  const handleUnlockUpTo = useCallback((char: string) => {
    setCustomPracticeText(null);
    setState((prev) => {
      const alpha = prev.settings.alphabet;
      const updatedProfile = unlockUpTo(
        prev.profiles[alpha],
        alpha,
        prev.settings.includeDigits,
        char,
      );
      roundStartSnapshotRef.current = takeConfidenceSnapshot(updatedProfile);
      setLesson(
        generateLesson(updatedProfile, alpha, prev.settings.includeDigits, {
          targetedWeakOnly: false,
        }),
      );
      setTargetedWeakOnly(false);
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [alpha]: updatedProfile,
        },
      };
    });
    setActiveTab('train');
  }, []);

  const handleTrainWeakSpots = useCallback(() => {
    setCustomPracticeText(null);
    setTargetedWeakOnly(true);
    const s = stateRef.current;
    const prof = s.profiles[s.settings.alphabet];
    roundStartSnapshotRef.current = takeConfidenceSnapshot(prof);
    setLesson(
      generateLesson(
        prof,
        s.settings.alphabet,
        s.settings.includeDigits,
        { targetedWeakOnly: true },
      ),
    );
    setActiveTab('train');
  }, []);

  const handleExitTargetedMode = useCallback(() => {
    setTargetedWeakOnly(false);
    const s = stateRef.current;
    const prof = s.profiles[s.settings.alphabet];
    roundStartSnapshotRef.current = takeConfidenceSnapshot(prof);
    setLesson(
      generateLesson(
        prof,
        s.settings.alphabet,
        s.settings.includeDigits,
        { targetedWeakOnly: false },
      ),
    );
  }, []);

  const handleResetProfile = useCallback(() => {
    setCustomPracticeText(null);
    setState((prev) => {
      const alpha = prev.settings.alphabet;
      const fresh = createInitialProfile(alpha);
      const withDigits = prev.settings.includeDigits
        ? ensureDigitsUnlockedFirst(fresh)
        : fresh;
      setTargetedWeakOnly(false);
      setUnlockedBannerChar(null);
      setLastRound(null);
      roundStartSnapshotRef.current = takeConfidenceSnapshot(withDigits);
      setLesson(
        generateLesson(withDigits, alpha, prev.settings.includeDigits, {
          targetedWeakOnly: false,
        }),
      );
      return {
        ...prev,
        profiles: {
          ...prev.profiles,
          [alpha]: withDigits,
        },
      };
    });
  }, []);

  const handleToggleMode = useCallback((mode: TrainingMode) => {
    setState((prev) => {
      const current = normalizeEnabledModes(prev.settings.enabledModes);
      const exists = current.includes(mode);
      if (exists && current.length <= 1) {
        return prev;
      }
      const nextModes = normalizeEnabledModes(
        exists ? current.filter((m) => m !== mode) : [...current, mode],
      );
      return {
        ...prev,
        settings: {
          ...prev.settings,
          enabledModes: nextModes,
          mode: nextModes[0],
        },
      };
    });
  }, []);

  const handleImportState = useCallback((next: MorseAppState) => {
    setCustomPracticeText(null);
    const normalizedModes = normalizeEnabledModes(
      next.settings.enabledModes ?? (next.settings.mode ? [next.settings.mode] : undefined),
    );
    const normalizedNext: MorseAppState = {
      ...next,
      multiModeMigrated: true,
      settings: {
        ...next.settings,
        enabledModes: normalizedModes,
        mode: normalizedModes[0],
      },
    };
    setState(normalizedNext);
    setTargetedWeakOnly(false);
    setUnlockedBannerChar(null);
    setLastRound(null);
    const prof = normalizedNext.profiles[normalizedNext.settings.alphabet];
    roundStartSnapshotRef.current = takeConfidenceSnapshot(prof);
    setLesson(
      generateLesson(
        prof,
        normalizedNext.settings.alphabet,
        normalizedNext.settings.includeDigits,
        { targetedWeakOnly: false },
      ),
    );
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1E232A] dark:bg-[#090B10] dark:text-[#F8FAFC]">
      <HeaderBar
        settings={state.settings}
        isDark={isDark}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onUpdateSettings={handleUpdateSettings}
      />

      <main className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        {activeTab !== 'studio' && (
          <AlphabetBar
            profile={currentProfile}
            settings={state.settings}
            focusChar={lesson.focusChar}
            recentDeltas={lastRound?.deltas}
            onSetFocus={handleSetFocus}
            onUnlockUpTo={handleUnlockUpTo}
          />
        )}

        {activeTab === 'train' && (
          <>
            <ModeSelector
              enabledModes={state.settings.enabledModes}
              listenSubMode={state.settings.listenSubMode}
              onToggleMode={handleToggleMode}
              onListenSubModeChange={(listenSubMode) =>
                handleUpdateSettings({ listenSubMode })
              }
            />
            <TrainerView
              profile={currentProfile}
              settings={state.settings}
              lesson={lesson}
              unlockedBannerChar={unlockedBannerChar}
              lastRound={lastRound}
              onDismissBanner={() => setUnlockedBannerChar(null)}
              onRecordAttempt={handleRecordAttempt}
              onCompleteRound={handleCompleteRound}
              onSkipRound={handleSkipRound}
              onExitTargetedMode={handleExitTargetedMode}
              onExitCustomMode={handleExitCustomMode}
            />
          </>
        )}

        {activeTab === 'radio' && (
          <RadioView
            profile={currentProfile}
            settings={state.settings}
            onUpdateSettings={handleUpdateSettings}
          />
        )}

        {activeTab === 'studio' && (
          <StudioView
            settings={state.settings}
            onUpdateSettings={handleUpdateSettings}
            onStartPractice={handleStartCustomPractice}
          />
        )}

        {activeTab === 'reference' && (
          <ReferenceView
            profile={currentProfile}
            settings={state.settings}
            isDark={isDark}
          />
        )}

        {activeTab === 'stats' && (
          <StatsView
            state={state}
            profile={currentProfile}
            settings={state.settings}
            isDark={isDark}
            onTrainWeakSpots={handleTrainWeakSpots}
            onImportState={handleImportState}
            onResetProfile={handleResetProfile}
          />
        )}
      </main>
    </div>
  );
}
