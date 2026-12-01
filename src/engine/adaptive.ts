import {
  DIGIT_SYMBOLS,
  EN_VOWELS,
  INITIAL_UNLOCKED_COUNT,
  RU_VOWELS,
  formatCodePretty,
  getSymbolMap,
  getSymbolsForAlphabet,
} from '../data/alphabets';
import { getWordsForAlphabet } from '../data/words';
import type {
  AlphabetId,
  BigramStats,
  ConfidenceZone,
  LessonCoachBrief,
  LessonGroup,
  LessonPlan,
  MorseAppState,
  ProgressProfile,
  SymbolDef,
  SymbolStats,
  ThemeMode,
  TrainingMode,
  UiLanguage,
  UserSettings,
} from '../types/morse';
import { detectDefaultUiLanguage } from '../i18n';

export const STORAGE_KEY = 'morse-keybr-v1';
export const CONFIDENCE_UNLOCK_THRESHOLD = 0.8;
export const RECOVER_THRESHOLD = 0.72;
export const MIN_ATTEMPTS_FOR_MASTER = 13;
export const MIN_ATTEMPTS_FOR_UNLOCK = 10;
export const SPEED_TARGET_MS = 1250;
export const LESSON_GROUP_COUNT = 6;
export const ALL_TRAINING_MODES: TrainingMode[] = ['listen', 'read', 'key'];

/** Preserves canonical learning order (listen -> read -> key) and ensures >= 1 active mode. */
export function normalizeEnabledModes(modes?: TrainingMode[]): TrainingMode[] {
  if (!Array.isArray(modes) || modes.length === 0) {
    return [...ALL_TRAINING_MODES];
  }
  const set = new Set(modes);
  const ordered = ALL_TRAINING_MODES.filter((m) => set.has(m));
  return ordered.length > 0 ? ordered : [...ALL_TRAINING_MODES];
}

/** Assigns contiguous stage modalities across groups inside a single level/round. */
export function getGroupMode(
  enabledModes: TrainingMode[],
  groupIndex: number,
  roundIndex = 0,
  totalGroups = LESSON_GROUP_COUNT,
): TrainingMode {
  const list = normalizeEnabledModes(enabledModes);
  if (list.length === 1) return list[0];

  const count = Math.max(1, totalGroups);
  const blockSize = Math.max(1, Math.ceil(count / list.length));
  const stageIdx = Math.min(list.length - 1, Math.floor(groupIndex / blockSize));

  if (list.length === 3) {
    return list[stageIdx];
  }
  return list[(stageIdx + roundIndex) % list.length];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeConfidence(
  attempts: number,
  emaAccuracy: number,
  emaReactionMs: number,
): number {
  const maturity = Math.min(1, attempts / MIN_ATTEMPTS_FOR_MASTER);
  const accScore = clamp((emaAccuracy - 0.52) / (0.92 - 0.52), 0, 1);
  const speedScore = clamp((3400 - emaReactionMs) / (3400 - SPEED_TARGET_MS), 0, 1);
  return Number((maturity * (0.68 * accScore + 0.32 * speedScore)).toFixed(3));
}

export function getConfidenceZone(confidence: number): ConfidenceZone {
  if (confidence < 0.4) return 'weak';
  if (confidence < CONFIDENCE_UNLOCK_THRESHOLD) return 'learning';
  return 'mastered';
}

export function createInitialSymbolStats(unlocked: boolean): SymbolStats {
  return {
    unlocked,
    attempts: 0,
    correct: 0,
    emaAccuracy: 0.72,
    emaReactionMs: 2600,
    confidence: 0,
    bestConfidence: 0,
    history: [],
  };
}

export function createInitialProfile(alphabet: AlphabetId): ProgressProfile {
  const all = getSymbolsForAlphabet(alphabet, true);
  const symbols: Record<string, SymbolStats> = {};
  let letterIndex = 0;

  for (const sym of all) {
    const unlocked = sym.category === 'letter' && letterIndex < INITIAL_UNLOCKED_COUNT;
    if (sym.category === 'letter') letterIndex += 1;
    symbols[sym.char] = createInitialSymbolStats(unlocked);
  }

  return {
    symbols,
    confusions: {},
    bigrams: {},
    roundsCompleted: 0,
    focusChar: all[0]?.char ?? null,
  };
}

export function createDefaultSettings(): UserSettings {
  return {
    uiLanguage: detectDefaultUiLanguage(),
    alphabet: 'en',
    includeDigits: false,
    mode: 'listen',
    enabledModes: [...ALL_TRAINING_MODES],
    listenSubMode: 'symbol',
    wpm: 15,
    farnsworthPauseMs: 320,
    toneHz: 650,
    hintMode: 'adaptive',
    soundEnabled: true,
    themeMode: 'system',
    keyThresholdMs: 160,
    letterCommitGapMs: 480,
  };
}

export function createInitialState(): MorseAppState {
  return {
    version: 1,
    defaultAlphabetMigratedToEn: true,
    v2FlowMigrated: true,
    themeSystemMigrated: true,
    multiModeMigrated: true,
    automatismMigrated: true,
    settings: createDefaultSettings(),
    profiles: {
      en: createInitialProfile('en'),
      ru: createInitialProfile('ru'),
    },
  };
}

function hydrateProfile(
  alphabet: AlphabetId,
  raw?: Partial<ProgressProfile>,
  recalibrate = false,
): ProgressProfile {
  const base = createInitialProfile(alphabet);
  if (!raw) return base;

  const symbols: Record<string, SymbolStats> = { ...base.symbols };
  if (raw.symbols) {
    for (const [char, stats] of Object.entries(raw.symbols)) {
      if (char in symbols && stats) {
        const attempts = Number(stats.attempts ?? 0);
        const emaAccuracy = Number(stats.emaAccuracy ?? 0.72);
        const emaReactionMs = Number(stats.emaReactionMs ?? 2600);
        const conf = recalibrate
          ? attempts > 0
            ? computeConfidence(attempts, emaAccuracy, emaReactionMs)
            : 0
          : Number(stats.confidence ?? 0);
        const best = recalibrate
          ? conf
          : Math.max(conf, Number(stats.bestConfidence ?? 0));
        symbols[char] = {
          unlocked: Boolean(stats.unlocked),
          attempts,
          correct: Number(stats.correct ?? 0),
          emaAccuracy,
          emaReactionMs,
          confidence: conf,
          bestConfidence: best,
          history: Array.isArray(stats.history) ? stats.history.slice(-20) : [],
        };
      }
    }
  }

  return {
    symbols,
    confusions: raw.confusions ?? {},
    bigrams: raw.bigrams ?? {},
    roundsCompleted: Number(raw.roundsCompleted ?? 0),
    focusChar: raw.focusChar ?? base.focusChar,
  };
}

function isProfileUntouched(profile: ProgressProfile): boolean {
  if (profile.roundsCompleted > 0) return false;
  return Object.values(profile.symbols).every((st) => st.attempts === 0);
}

export function loadAppState(): MorseAppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const rawText = window.localStorage.getItem(STORAGE_KEY);
    if (!rawText) return createInitialState();
    const parsed = JSON.parse(rawText) as Partial<MorseAppState>;
    const mergedSettings: UserSettings = {
      ...createDefaultSettings(),
      ...(parsed.settings ?? {}),
    };
    const rawLang = parsed.settings?.uiLanguage as UiLanguage | undefined;
    if (rawLang !== 'en' && rawLang !== 'ru' && rawLang !== 'es') {
      mergedSettings.uiLanguage = detectDefaultUiLanguage();
    }

    if (!parsed.defaultAlphabetMigratedToEn) {
      mergedSettings.alphabet = 'en';
    }
    if (!parsed.themeSystemMigrated) {
      mergedSettings.themeMode = 'system';
    } else {
      const candidate = mergedSettings.themeMode as ThemeMode | undefined;
      if (candidate !== 'system' && candidate !== 'light' && candidate !== 'dark') {
        mergedSettings.themeMode = 'system';
      }
    }

    if (!parsed.multiModeMigrated) {
      mergedSettings.enabledModes = [...ALL_TRAINING_MODES];
      mergedSettings.mode = 'listen';
    } else {
      mergedSettings.enabledModes = normalizeEnabledModes(mergedSettings.enabledModes);
      mergedSettings.mode = mergedSettings.enabledModes[0];
    }

    const needsRecalibration = !parsed.automatismMigrated;
    let enProfile = hydrateProfile('en', parsed.profiles?.en, needsRecalibration);
    let ruProfile = hydrateProfile('ru', parsed.profiles?.ru, needsRecalibration);

    if (!parsed.v2FlowMigrated) {
      if (isProfileUntouched(enProfile)) enProfile = createInitialProfile('en');
      if (isProfileUntouched(ruProfile)) ruProfile = createInitialProfile('ru');
    }

    return {
      version: 1,
      defaultAlphabetMigratedToEn: true,
      v2FlowMigrated: true,
      themeSystemMigrated: true,
      multiModeMigrated: true,
      automatismMigrated: true,
      settings: mergedSettings,
      profiles: {
        en: enProfile,
        ru: ruProfile,
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: MorseAppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getActiveSymbols(
  profile: ProgressProfile,
  alphabet: AlphabetId,
  includeDigits: boolean,
): SymbolDef[] {
  const catalog = getSymbolsForAlphabet(alphabet, includeDigits);
  const unlocked = catalog.filter((sym) => profile.symbols[sym.char]?.unlocked);
  if (unlocked.length > 0) return unlocked;
  return catalog.slice(0, INITIAL_UNLOCKED_COUNT);
}

export interface AttemptInput {
  expected: string;
  actual: string | null;
  prevChar: string | null;
  reactionMs: number;
  firstTry: boolean;
  /** When true (e.g. whole-word listening mode), accuracy counts fully without any speed penalty. */
  ignoreSpeed?: boolean;
}

export function recordAttempt(
  profile: ProgressProfile,
  input: AttemptInput,
): ProgressProfile {
  const prevStats = profile.symbols[input.expected] ?? createInitialSymbolStats(true);
  const isCorrect = input.actual === input.expected;
  const boundedMs = clamp(input.reactionMs, 220, 6500);

  const nextAttempts = prevStats.attempts + 1;
  const nextCorrect = prevStats.correct + (isCorrect ? 1 : 0);
  const alphaAcc = 0.18;
  const alphaSpeed = 0.18;

  const nextEmaAcc =
    prevStats.attempts === 0
      ? isCorrect
        ? 0.85
        : 0.45
      : prevStats.emaAccuracy * (1 - alphaAcc) + (isCorrect ? 1 : 0) * alphaAcc;

  const nextEmaMs = input.ignoreSpeed
    ? isCorrect
      ? prevStats.attempts === 0
        ? SPEED_TARGET_MS
        : prevStats.emaReactionMs * (1 - alphaSpeed) +
          Math.min(prevStats.emaReactionMs, SPEED_TARGET_MS) * alphaSpeed
      : prevStats.emaReactionMs
    : prevStats.attempts === 0
      ? isCorrect
        ? boundedMs
        : Math.max(boundedMs, 2600)
      : isCorrect
        ? prevStats.emaReactionMs * (1 - alphaSpeed) + boundedMs * alphaSpeed
        : prevStats.emaReactionMs * 0.9 + Math.max(boundedMs, 3000) * 0.1;

  const nextConfidence = computeConfidence(nextAttempts, nextEmaAcc, nextEmaMs);
  const nextBest = Math.max(prevStats.bestConfidence ?? 0, nextConfidence);
  const nextHistory = [...prevStats.history, nextConfidence].slice(-20);

  const nextSymbols: Record<string, SymbolStats> = {
    ...profile.symbols,
    [input.expected]: {
      ...prevStats,
      unlocked: true,
      attempts: nextAttempts,
      correct: nextCorrect,
      emaAccuracy: Number(nextEmaAcc.toFixed(4)),
      emaReactionMs: Math.round(nextEmaMs),
      confidence: nextConfidence,
      bestConfidence: nextBest,
      history: nextHistory,
    },
  };

  // Update confusion matrix
  const nextConfusions: Record<string, Record<string, number>> = { ...profile.confusions };
  const row = { ...(nextConfusions[input.expected] ?? {}) };
  if (isCorrect && input.firstTry) {
    for (const [k, v] of Object.entries(row)) {
      const decayed = Number((v * 0.85).toFixed(3));
      if (decayed < 0.08) delete row[k];
      else row[k] = decayed;
    }
  } else if (!isCorrect && input.actual && input.actual !== input.expected) {
    row[input.actual] = Number(((row[input.actual] ?? 0) + 1).toFixed(3));
  }
  nextConfusions[input.expected] = row;

  // Update bigram transition stats (keep transition time untouched when ignoreSpeed is set)
  const nextBigrams: Record<string, BigramStats> = { ...profile.bigrams };
  if (input.prevChar) {
    const pair = `${input.prevChar}${input.expected}`;
    const prevBg = nextBigrams[pair] ?? { attempts: 0, errors: 0, emaMs: 2200 };
    nextBigrams[pair] = {
      attempts: prevBg.attempts + 1,
      errors: prevBg.errors + (isCorrect ? 0 : 1),
      emaMs: input.ignoreSpeed
        ? prevBg.emaMs
        : Math.round(
            prevBg.attempts === 0
              ? boundedMs
              : prevBg.emaMs * 0.78 + boundedMs * 0.22,
          ),
    };
  }

  return {
    ...profile,
    symbols: nextSymbols,
    confusions: nextConfusions,
    bigrams: nextBigrams,
  };
}

export function evaluateRoundAndUnlock(
  profile: ProgressProfile,
  alphabet: AlphabetId,
  includeDigits: boolean,
): { profile: ProgressProfile; unlockedChar: string | null } {
  const catalog = getSymbolsForAlphabet(alphabet, includeDigits);
  const unlockedList = catalog.filter((sym) => profile.symbols[sym.char]?.unlocked);
  const lockedList = catalog.filter((sym) => !profile.symbols[sym.char]?.unlocked);

  const nextProfile: ProgressProfile = {
    ...profile,
    roundsCompleted: profile.roundsCompleted + 1,
  };

  if (unlockedList.length === 0 || lockedList.length === 0) {
    return { profile: nextProfile, unlockedChar: null };
  }

  const allReady = unlockedList.every((sym) => {
    const st = profile.symbols[sym.char];
    return (
      (st?.confidence ?? 0) >= CONFIDENCE_UNLOCK_THRESHOLD &&
      (st?.attempts ?? 0) >= MIN_ATTEMPTS_FOR_UNLOCK
    );
  });

  if (!allReady) {
    return { profile: nextProfile, unlockedChar: null };
  }

  const nextSymbol = lockedList[0];
  return {
    unlockedChar: nextSymbol.char,
    profile: {
      ...nextProfile,
      focusChar: nextSymbol.char,
      symbols: {
        ...nextProfile.symbols,
        [nextSymbol.char]: createInitialSymbolStats(true),
      },
    },
  };
}

export function unlockUpTo(
  profile: ProgressProfile,
  alphabet: AlphabetId,
  includeDigits: boolean,
  targetChar: string,
): ProgressProfile {
  const catalog = getSymbolsForAlphabet(alphabet, includeDigits);
  const idx = catalog.findIndex((sym) => sym.char === targetChar);
  if (idx < 0) return profile;

  const nextSymbols = { ...profile.symbols };
  for (let i = 0; i <= idx; i++) {
    const c = catalog[i].char;
    const prev = nextSymbols[c] ?? createInitialSymbolStats(true);
    nextSymbols[c] = { ...prev, unlocked: true };
  }

  return {
    ...profile,
    symbols: nextSymbols,
    focusChar: targetChar,
  };
}

export function ensureDigitsUnlockedFirst(profile: ProgressProfile): ProgressProfile {
  const digitChars = DIGIT_SYMBOLS.map((d) => d.char);
  const anyUnlocked = digitChars.some((c) => profile.symbols[c]?.unlocked);
  if (anyUnlocked) return profile;

  const nextSymbols = { ...profile.symbols };
  for (const c of digitChars.slice(0, 2)) {
    const prev = nextSymbols[c] ?? createInitialSymbolStats(true);
    nextSymbols[c] = { ...prev, unlocked: true };
  }
  return {
    ...profile,
    symbols: nextSymbols,
  };
}

export function pickFocusChar(profile: ProgressProfile, activeSymbols: SymbolDef[]): string {
  if (activeSymbols.length === 0) return 'E';

  // 1. Respect manually selected or current focus if not yet mastered
  const currentFocus = profile.focusChar;
  if (currentFocus && activeSymbols.some((s) => s.char === currentFocus)) {
    const st = profile.symbols[currentFocus];
    if (st && st.confidence < CONFIDENCE_UNLOCK_THRESHOLD) {
      return currentFocus;
    }
  }

  // 2. First priority: newly unlocked / unmastered symbols (never reached 80% yet)
  const unmastered = activeSymbols
    .filter((sym) => {
      const st = profile.symbols[sym.char];
      return (st?.bestConfidence ?? 0) < CONFIDENCE_UNLOCK_THRESHOLD &&
        (st?.confidence ?? 0) < CONFIDENCE_UNLOCK_THRESHOLD;
    })
    .sort((a, b) => (profile.symbols[a.char]?.confidence ?? 0) - (profile.symbols[b.char]?.confidence ?? 0));

  if (unmastered.length > 0) {
    return unmastered[0].char;
  }

  // 3. Keybr recoverKeys: previously mastered symbols that dipped below recover threshold
  const slipping = activeSymbols
    .filter((sym) => {
      const st = profile.symbols[sym.char];
      return (st?.bestConfidence ?? 0) >= CONFIDENCE_UNLOCK_THRESHOLD &&
        (st?.confidence ?? 0) < RECOVER_THRESHOLD;
    })
    .sort((a, b) => (profile.symbols[a.char]?.confidence ?? 0) - (profile.symbols[b.char]?.confidence ?? 0));

  if (slipping.length > 0) {
    return slipping[0].char;
  }

  // 4. Fallback: lowest confidence overall
  let lowest = activeSymbols[0];
  let lowestScore = profile.symbols[lowest.char]?.confidence ?? 0;
  for (const sym of activeSymbols) {
    const conf = profile.symbols[sym.char]?.confidence ?? 0;
    if (conf < lowestScore) {
      lowestScore = conf;
      lowest = sym;
    }
  }
  return lowest.char;
}

export interface UnlockHorizon {
  nextChar: string | null;
  readinessPct: number;
  estRoundsLeft: number;
  bottleneckChar: string | null;
}

export function estimateUnlockHorizon(
  profile: ProgressProfile,
  alphabet: AlphabetId,
  includeDigits: boolean,
): UnlockHorizon {
  const catalog = getSymbolsForAlphabet(alphabet, includeDigits);
  const unlocked = catalog.filter((sym) => profile.symbols[sym.char]?.unlocked);
  const locked = catalog.filter((sym) => !profile.symbols[sym.char]?.unlocked);

  const nextChar = locked[0]?.char ?? null;
  if (unlocked.length === 0) {
    return { nextChar, readinessPct: 0, estRoundsLeft: 2, bottleneckChar: null };
  }

  const ratioSum = unlocked.reduce((sum, sym) => {
    const st = profile.symbols[sym.char];
    const confRatio = Math.min(1, (st?.confidence ?? 0) / CONFIDENCE_UNLOCK_THRESHOLD);
    const attRatio = Math.min(1, (st?.attempts ?? 0) / MIN_ATTEMPTS_FOR_UNLOCK);
    return sum + Math.min(confRatio, attRatio);
  }, 0);
  const readinessPct = Math.round((ratioSum / unlocked.length) * 100);

  let bottleneckChar: string | null = null;
  let minProgress = 1;
  for (const sym of unlocked) {
    const st = profile.symbols[sym.char];
    const conf = st?.confidence ?? 0;
    const att = st?.attempts ?? 0;
    const isReady = conf >= CONFIDENCE_UNLOCK_THRESHOLD && att >= MIN_ATTEMPTS_FOR_UNLOCK;
    const prog = Math.min(conf / CONFIDENCE_UNLOCK_THRESHOLD, att / MIN_ATTEMPTS_FOR_UNLOCK);
    if (!isReady && prog < minProgress) {
      minProgress = prog;
      bottleneckChar = sym.char;
    }
  }

  if (!bottleneckChar) {
    return { nextChar, readinessPct: 100, estRoundsLeft: 1, bottleneckChar: null };
  }

  const st = profile.symbols[bottleneckChar];
  const confGap = Math.max(0, CONFIDENCE_UNLOCK_THRESHOLD - (st?.confidence ?? 0));
  const attGap = Math.max(0, MIN_ATTEMPTS_FOR_UNLOCK - (st?.attempts ?? 0));
  const roundsByAtt = Math.ceil(attGap / 6);

  let stepPerRound = 0.24;
  if (st && st.history.length >= 6) {
    const recent = st.history.slice(-8);
    const slopePerAttempt = (recent[recent.length - 1] - recent[0]) / (recent.length - 1);
    if (slopePerAttempt > 0.02) {
      stepPerRound = clamp(slopePerAttempt * 6, 0.14, 0.36);
    }
  }

  const roundsByConf = Math.ceil(confGap / stepPerRound);
  const estRoundsLeft = clamp(Math.max(roundsByAtt, roundsByConf), 1, 8);

  return {
    nextChar,
    readinessPct,
    estRoundsLeft,
    bottleneckChar,
  };
}

export interface ConfusionPair {
  expected: string;
  actual: string;
  score: number;
}

export function getTopConfusions(profile: ProgressProfile, limit = 6): ConfusionPair[] {
  const pairs: ConfusionPair[] = [];
  for (const [expected, row] of Object.entries(profile.confusions)) {
    for (const [actual, score] of Object.entries(row)) {
      if (score >= 0.35) {
        pairs.push({ expected, actual, score });
      }
    }
  }
  return pairs.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface WeakBigram {
  pair: string;
  attempts: number;
  errors: number;
  errorRate: number;
  emaMs: number;
}

export function getWeakBigrams(
  profile: ProgressProfile,
  activeCharSet: Set<string>,
  limit = 6,
): WeakBigram[] {
  const items: WeakBigram[] = [];
  for (const [pair, st] of Object.entries(profile.bigrams)) {
    if (pair.length !== 2) continue;
    if (!activeCharSet.has(pair[0]) || !activeCharSet.has(pair[1])) continue;
    if (st.attempts < 2) continue;
    const errorRate = st.errors / st.attempts;
    if (errorRate > 0.12 || st.emaMs > 2300) {
      items.push({
        pair,
        attempts: st.attempts,
        errors: st.errors,
        errorRate,
        emaMs: st.emaMs,
      });
    }
  }
  return items
    .sort((a, b) => b.errorRate * 2 + b.emaMs / 3000 - (a.errorRate * 2 + a.emaMs / 3000))
    .slice(0, limit);
}

function createRng(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickWeightedChar(
  candidates: { char: string; weight: number }[],
  rand: () => number,
): string {
  const total = candidates.reduce((acc, c) => acc + Math.max(0.05, c.weight), 0);
  let r = rand() * total;
  for (const item of candidates) {
    r -= Math.max(0.05, item.weight);
    if (r <= 0) return item.char;
  }
  return candidates[candidates.length - 1].char;
}

function buildPseudoword(
  length: number,
  activeSymbols: SymbolDef[],
  weights: Record<string, number>,
  alphabet: AlphabetId,
  rand: () => number,
): string {
  const vowelsSet = alphabet === 'ru' ? RU_VOWELS : EN_VOWELS;
  const activeVowels = activeSymbols.filter((s) => vowelsSet.has(s.char));
  const activeConsonants = activeSymbols.filter((s) => !vowelsSet.has(s.char));

  let expectVowel = rand() < 0.45;
  let result = '';

  for (let i = 0; i < length; i++) {
    const pool =
      expectVowel && activeVowels.length > 0
        ? activeVowels
        : !expectVowel && activeConsonants.length > 0
          ? activeConsonants
          : activeSymbols;

    const weighted = pool.map((sym) => ({
      char: sym.char,
      weight: weights[sym.char] ?? 0.5,
    }));
    const chosen = pickWeightedChar(weighted, rand);
    result += chosen;

    if (vowelsSet.has(chosen)) {
      expectVowel = rand() < 0.2;
    } else {
      expectVowel = rand() < 0.78;
    }
  }
  return result;
}

function ensureFocusInGroup(text: string, focusChar: string, rand: () => number): string {
  if (text.includes(focusChar) || text.length === 0) return text;
  const pos = Math.floor(rand() * text.length);
  return text.slice(0, pos) + focusChar + text.slice(pos + 1);
}

function describeCodeContrast(a: SymbolDef, b: SymbolDef): string {
  const aFirst = a.code[0] === '.' ? 'с точки (·)' : 'с тире (−)';
  const bFirst = b.code[0] === '.' ? 'с точки (·)' : 'с тире (−)';
  if (aFirst !== bFirst) {
    return `${a.display} начинается ${aFirst}, а ${b.display} — ${bFirst}. Сравним их рядом в этом раунде.`;
  }
  if (a.code.length !== b.code.length) {
    return `У ${a.display} (${formatCodePretty(a.code)}) ${a.code.length} имп., а у ${b.display} (${formatCodePretty(b.code)}) — ${b.code.length}. Потренируем рядом.`;
  }
  return `Обе длины ${a.code.length}, но разный ритм: ${a.display} (${formatCodePretty(a.code)}) vs ${b.display} (${formatCodePretty(b.code)}).`;
}

function buildCoachBrief(params: {
  focusDef: SymbolDef;
  focusStats: SymbolStats | undefined;
  topConfusions: ConfusionPair[];
  weakBigrams: WeakBigram[];
  symbolMap: Record<string, SymbolDef>;
  targetedWeakOnly: boolean;
}): LessonCoachBrief {
  const { focusDef, focusStats, topConfusions, weakBigrams, symbolMap, targetedWeakOnly } = params;
  const attempts = focusStats?.attempts ?? 0;
  const conf = focusStats?.confidence ?? 0;
  const bestConf = focusStats?.bestConfidence ?? 0;

  if (topConfusions.length > 0) {
    const primary =
      topConfusions.find((c) => c.expected === focusDef.char || c.actual === focusDef.char) ??
      topConfusions[0];
    if (primary.score >= 0.8) {
      const defA = symbolMap[primary.expected];
      const defB = symbolMap[primary.actual];
      if (defA && defB) {
        return {
          kind: 'confusion-pair',
          headline: `Путаются ${defA.display} и ${defB.display} — разводим в одном раунде`,
          tip: describeCodeContrast(defA, defB),
          contrastPair: [defA.char, defB.char],
          focusChar: focusDef.char,
        };
      }
    }
  }

  if (attempts < 4) {
    return {
      kind: 'new-symbol',
      headline: `Осваиваем знак ${focusDef.display} (${formatCodePretty(focusDef.code)} · «${focusDef.chant}»)`,
      tip: `Он встроен в группы этого уровня вместе с уже выученными буквами — так ритм укладывается в автоматизм.`,
      focusChar: focusDef.char,
    };
  }

  if (bestConf >= CONFIDENCE_UNLOCK_THRESHOLD && conf < RECOVER_THRESHOLD) {
    return {
      kind: 'recover',
      headline: `Освежаем знак ${focusDef.display} (${Math.round(conf * 100)}%)`,
      tip: `Он уже был в зелёной зоне, но чуть просел — короткая разминка быстро вернёт его на место.`,
      focusChar: focusDef.char,
      confidencePct: Math.round(conf * 100),
    };
  }

  if (weakBigrams.length > 0) {
    const bg = weakBigrams[0];
    return {
      kind: 'weak-bigram',
      headline: `Подтягиваем связку «${bg.pair}»`,
      tip: `Этот переход замедлял темп (${bg.emaMs} мс) — он уже добавлен в группы этого раунда.`,
      focusChar: focusDef.char,
      bigramPair: bg.pair,
      bigramMs: bg.emaMs,
    };
  }

  if (targetedWeakOnly || conf < CONFIDENCE_UNLOCK_THRESHOLD) {
    const pct = Math.round(conf * 100);
    return {
      kind: 'focus-boost',
      headline: `Фокус на ${focusDef.display} (уверенность ${pct}%)`,
      tip: `Знак ${focusDef.display} есть в каждой группе. До зелёной зоны 80% остался один уверенный рывок.`,
      focusChar: focusDef.char,
      confidencePct: pct,
    };
  }

  return {
    kind: 'steady-flow',
    headline: `Спокойный поток на знакомых знаках`,
    tip: `Укрепляем мышечную память слуха — ритм уже ложится сам.`,
    focusChar: focusDef.char,
  };
}

export function generateLesson(
  profile: ProgressProfile,
  alphabet: AlphabetId,
  includeDigits: boolean,
  options: { targetedWeakOnly?: boolean; seed?: number } = {},
): LessonPlan {
  const rand = createRng(options.seed);
  const activeSymbols = getActiveSymbols(profile, alphabet, includeDigits);
  const activeChars = activeSymbols.map((s) => s.char);
  const activeSet = new Set(activeChars);
  const symbolMap = getSymbolMap(alphabet, includeDigits);

  const focusChar = pickFocusChar(profile, activeSymbols);
  const focusDef = symbolMap[focusChar] ?? activeSymbols[0];
  const weakTargets = activeSymbols
    .filter((s) => (profile.symbols[s.char]?.confidence ?? 0) < CONFIDENCE_UNLOCK_THRESHOLD)
    .sort((a, b) => (profile.symbols[a.char]?.confidence ?? 0) - (profile.symbols[b.char]?.confidence ?? 0))
    .map((s) => s.char);

  const avgAttempts =
    activeSymbols.reduce((s, sym) => s + (profile.symbols[sym.char]?.attempts ?? 0), 0) /
    Math.max(1, activeSymbols.length);

  const weights: Record<string, number> = {};
  const reviewWeights: Record<string, number> = {};
  for (const sym of activeSymbols) {
    const st = profile.symbols[sym.char];
    const conf = st?.confidence ?? 0;
    const att = st?.attempts ?? 0;

    // Healthy retention floor so previously learned letters keep getting active practice
    let w = Math.max(0.48, 1.32 - conf * 0.82);
    if (avgAttempts > 0 && att < avgAttempts * 0.85) {
      w *= 1.3;
    }
    reviewWeights[sym.char] = w;

    if (sym.char === focusChar) w *= 1.65;
    if (options.targetedWeakOnly) {
      w = weakTargets.includes(sym.char) ? w * 2.2 : 0.2;
    }
    weights[sym.char] = w;
  }

  const reviewSymbols = activeSymbols.filter((s) => s.char !== focusChar);
  const reviewSet = new Set(reviewSymbols.map((s) => s.char));

  const topConfusions = getTopConfusions(profile, 4).filter(
    (p) => activeSet.has(p.expected) && activeSet.has(p.actual),
  );
  const weakBigrams = getWeakBigrams(profile, activeSet, 4);

  const coachBrief = buildCoachBrief({
    focusDef,
    focusStats: profile.symbols[focusChar],
    topConfusions,
    weakBigrams,
    symbolMap,
    targetedWeakOnly: Boolean(options.targetedWeakOnly),
  });

  // Real words using only unlocked symbols
  const dictionary = getWordsForAlphabet(alphabet).filter(
    (word) => word.length >= 2 && word.length <= 5 && [...word].every((ch) => activeSet.has(ch)),
  );

  const scoredFocusWords = dictionary
    .filter((w) => w.includes(focusChar))
    .map((word) => {
      let score = 0;
      for (const ch of word) score += weights[ch] ?? 0.35;
      for (const bg of weakBigrams) {
        if (word.includes(bg.pair)) score += 1.6;
      }
      return { word, score: score / Math.sqrt(word.length) + rand() * 0.45 };
    })
    .sort((a, b) => b.score - a.score);

  // Real words built purely from previously learned letters (active recall!)
  const scoredReviewWords = dictionary
    .filter((w) => [...w].every((ch) => reviewSet.has(ch)))
    .map((word) => {
      let score = 0;
      for (const ch of word) score += reviewWeights[ch] ?? 0.5;
      return { word, score: score / Math.sqrt(word.length) + rand() * 0.5 };
    })
    .sort((a, b) => b.score - a.score);

  const groups: LessonGroup[] = [];
  const usedTexts = new Set<string>();

  const pushUniqueGroup = (text: string, isRealWord: boolean): boolean => {
    if (!text) return false;
    usedTexts.add(text);
    groups.push({ text, chars: [...text], isRealWord });
    return true;
  };

  const makeDistinctPseudo = (
    len: number,
    pool: SymbolDef[],
    poolWeights: Record<string, number>,
    mustContainFocus: boolean,
  ): string => {
    for (let attempt = 0; attempt < 6; attempt++) {
      let candidate = buildPseudoword(len, pool, poolWeights, alphabet, rand);
      if (mustContainFocus) {
        candidate = ensureFocusInGroup(candidate, focusChar, rand);
      }
      if (!usedTexts.has(candidate)) return candidate;
    }
    const fallback = buildPseudoword(len, pool, poolWeights, alphabet, rand);
    return mustContainFocus ? ensureFocusInGroup(fallback, focusChar, rand) : fallback;
  };

  for (let idx = 0; idx < LESSON_GROUP_COUNT; idx++) {
    // Group 1: contrast confusion pair, weak bigram, or structural Morse neighbor drill (4 chars)
    if (idx === 1) {
      if (coachBrief.contrastPair) {
        const [a, b] = coachBrief.contrastPair;
        const drill = ensureFocusInGroup(`${a}${b}${a}${b}`, focusChar, rand);
        pushUniqueGroup(drill, false);
        continue;
      }
      if (weakBigrams.length > 0) {
        const bg = weakBigrams[0];
        const partner =
          reviewSymbols.length > 0
            ? reviewSymbols[Math.floor(rand() * reviewSymbols.length)].char
            : focusChar;
        const drill = ensureFocusInGroup(`${bg.pair}${partner}${focusChar}`, focusChar, rand);
        pushUniqueGroup(drill, false);
        continue;
      }
      const unlockedNeighbors = (focusDef?.neighbors ?? []).filter((n) => activeSet.has(n));
      if (unlockedNeighbors.length > 0) {
        const partner = unlockedNeighbors[Math.floor(rand() * unlockedNeighbors.length)];
        const second =
          reviewSymbols.length > 1
            ? reviewSymbols.find((s) => s.char !== partner)?.char ?? partner
            : partner;
        const drill = `${focusChar}${partner}${second}${focusChar}`;
        pushUniqueGroup(drill, false);
        continue;
      }
    }

    // Group 2 (and Group 5 once >= 4 symbols unlocked): dedicated review of previously learned letters!
    const isReviewSlot =
      !options.targetedWeakOnly &&
      ((idx === 2 && reviewSymbols.length >= 2) ||
        (idx === 5 && reviewSymbols.length >= 3));

    if (isReviewSlot) {
      const reviewWord = scoredReviewWords.find((w) => !usedTexts.has(w.word));
      if (reviewWord && rand() < 0.78) {
        pushUniqueGroup(reviewWord.word, true);
        continue;
      }
      const revLen = idx === 5 ? 3 : 4;
      const revPseudo = makeDistinctPseudo(revLen, reviewSymbols, reviewWeights, false);
      pushUniqueGroup(revPseudo, false);
      continue;
    }

    // Prefer real words that naturally blend focusChar with earlier learned letters
    const maxLen = idx >= 4 ? 4 : 5;
    const candidateWord = scoredFocusWords.find(
      (w) => !usedTexts.has(w.word) && w.word.length <= maxLen,
    );
    if (candidateWord && !options.targetedWeakOnly && rand() < 0.72) {
      pushUniqueGroup(candidateWord.word, true);
      continue;
    }

    // Brisk 3–4 chars for the keying stage (groups 4–5), 4–5 chars for listen/read (groups 0–3)
    const len = idx >= 4 ? 3 + Math.floor(rand() * 2) : 4 + Math.floor(rand() * 2);
    const pseudo = makeDistinctPseudo(len, activeSymbols, weights, true);
    pushUniqueGroup(pseudo, false);
  }

  return {
    groups,
    focusChar,
    weakTargets: weakTargets.slice(0, 4),
    targetedMode: Boolean(options.targetedWeakOnly),
    coachBrief,
  };
}
