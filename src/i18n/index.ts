import { formatCodePretty, makeCwSyllables } from '../data/alphabets';
import type {
  AlphabetId,
  LessonCoachBrief,
  MorseTimbre,
  SymbolDef,
  ThemeMode,
  TrainingMode,
  UiLanguage,
} from '../types/morse';

export const UI_LANGUAGE_OPTIONS: { id: UiLanguage; short: string; native: string }[] = [
  { id: 'en', short: 'EN', native: 'English' },
  { id: 'ru', short: 'RU', native: 'Русский' },
  { id: 'es', short: 'ES', native: 'Español' },
];

export function detectDefaultUiLanguage(
  browserLanguages?: readonly string[],
): UiLanguage {
  const candidates: string[] = [];
  if (browserLanguages && browserLanguages.length > 0) {
    candidates.push(...browserLanguages);
  } else if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      candidates.push(...navigator.languages);
    } else if (navigator.language) {
      candidates.push(navigator.language);
    }
  }

  for (const raw of candidates) {
    const code = raw.toLowerCase().trim();
    if (code.startsWith('ru')) return 'ru';
    if (code.startsWith('es')) return 'es';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

export interface LocalizedSymbolCues {
  syllables: string[];
  chant: string;
  /** Culturally appropriate secondary memory cue (never shows Russian mnemonics to non-Russian users). */
  memoryCue: string | null;
  /** Short badge line for intro/reference cards. */
  subBadge: string | null;
  /** Localized extra note for special Cyrillic letters. */
  note: string | null;
}

export function getLocalizedSymbolCues(
  sym: SymbolDef,
  uiLang: UiLanguage,
  alphabet: AlphabetId,
): LocalizedSymbolCues {
  const useRussianChants = uiLang === 'ru' && alphabet === 'ru';
  const syllables = useRussianChants ? sym.syllables : makeCwSyllables(sym.code);
  const chant = useRussianChants ? sym.chant : syllables.join('-');

  let note: string | null = null;
  if (sym.noteKey === 'ruYo') {
    note =
      uiLang === 'ru'
        ? 'Также передаёт Ё'
        : uiLang === 'es'
          ? 'También transmite Ё'
          : 'Also transmits Ё';
  } else if (sym.noteKey === 'ruHardSign') {
    note =
      uiLang === 'ru'
        ? 'Редкий знак; допустимо заменять на Ь'
        : uiLang === 'es'
          ? 'Signo poco común; puede sustituirse por Ь'
          : 'Rare letter; may be substituted with Ь';
  }

  if (uiLang === 'ru') {
    const memoryCue = sym.ruTwin
      ? `как рус. ${sym.ruTwin}`
      : sym.latinTwin
        ? `лат. ${sym.latinTwin}`
        : null;
    const subBadge = memoryCue;
    return { syllables, chant, memoryCue, subBadge, note };
  }

  if (uiLang === 'es') {
    if (sym.mnemonicEs) {
      return {
        syllables,
        chant,
        memoryCue: sym.mnemonicEs,
        subBadge: `Mnemotecnia (O = −): «${sym.mnemonicEs}»`,
        note,
      };
    }
    const twin = sym.latinTwin ? `Latín: ${sym.latinTwin}` : null;
    return { syllables, chant, memoryCue: twin, subBadge: twin, note };
  }

  // English ('en')
  if (sym.mnemonicEn) {
    const extra = sym.char === 'V' ? " (Beethoven's 5th)" : '';
    return {
      syllables,
      chant,
      memoryCue: `${sym.mnemonicEn}${extra}`,
      subBadge: `Rhythm: “${sym.mnemonicEn}”${extra}`,
      note,
    };
  }
  const twin = sym.latinTwin ? `Latin twin: ${sym.latinTwin}` : null;
  return { syllables, chant, memoryCue: twin, subBadge: twin, note };
}

export function localizeCoachBrief(
  brief: LessonCoachBrief,
  symbolMap: Record<string, SymbolDef>,
  uiLang: UiLanguage,
  alphabet: AlphabetId,
): LessonCoachBrief {
  if (uiLang === 'ru') return brief;

  const focusDef = brief.focusChar ? symbolMap[brief.focusChar] : undefined;

  if (brief.kind === 'custom-text') {
    return uiLang === 'es'
      ? {
          ...brief,
          headline: 'Práctica con tu propio texto',
          tip: 'Entrena tu frase de oído, leyendo o con el manipulador. Pulsa «Texto propio ×» para volver al curso adaptativo.',
        }
      : {
          ...brief,
          headline: 'Practicing your custom text',
          tip: 'Drill your phrase by ear, by sight, or with the telegraph key. Click “Custom text ×” to return to the adaptive flow.',
        };
  }

  if (brief.kind === 'confusion-pair' && brief.contrastPair) {
    const defA = symbolMap[brief.contrastPair[0]];
    const defB = symbolMap[brief.contrastPair[1]];
    if (defA && defB) {
      const aStartsDot = defA.code[0] === '.';
      const bStartsDot = defB.code[0] === '.';
      if (uiLang === 'es') {
        const aFirst = aStartsDot ? 'con punto (·)' : 'con raya (−)';
        const bFirst = bStartsDot ? 'con punto (·)' : 'con raya (−)';
        const tip =
          aStartsDot !== bStartsDot
            ? `${defA.display} empieza ${aFirst} y ${defB.display} ${bFirst}. Las comparamos juntas en esta ronda.`
            : defA.code.length !== defB.code.length
              ? `${defA.display} (${formatCodePretty(defA.code)}) tiene ${defA.code.length} signos y ${defB.display} (${formatCodePretty(defB.code)}) tiene ${defB.code.length}.`
              : `Misma longitud (${defA.code.length}), distinto ritmo: ${defA.display} (${formatCodePretty(defA.code)}) frente a ${defB.display} (${formatCodePretty(defB.code)}).`;
        return {
          ...brief,
          headline: `Sueles confundir ${defA.display} y ${defB.display} — las separamos en esta ronda`,
          tip,
        };
      }
      const aFirst = aStartsDot ? 'with a dot (·)' : 'with a dash (−)';
      const bFirst = bStartsDot ? 'with a dot (·)' : 'with a dash (−)';
      const tip =
        aStartsDot !== bStartsDot
          ? `${defA.display} starts ${aFirst}, while ${defB.display} starts ${bFirst}. Let’s contrast them side by side.`
          : defA.code.length !== defB.code.length
            ? `${defA.display} (${formatCodePretty(defA.code)}) has ${defA.code.length} elements, while ${defB.display} (${formatCodePretty(defB.code)}) has ${defB.code.length}.`
            : `Both have ${defA.code.length} elements, different rhythm: ${defA.display} (${formatCodePretty(defA.code)}) vs ${defB.display} (${formatCodePretty(defB.code)}).`;
      return {
        ...brief,
        headline: `Mixing up ${defA.display} and ${defB.display} — drilling them together`,
        tip,
      };
    }
  }

  if (brief.kind === 'new-symbol' && focusDef) {
    const cues = getLocalizedSymbolCues(focusDef, uiLang, alphabet);
    return uiLang === 'es'
      ? {
          ...brief,
          headline: `Aprendiendo ${focusDef.display} (${formatCodePretty(focusDef.code)} · «${cues.chant}»)`,
          tip: 'Aparece mezclado con letras ya conocidas para fijar el ritmo de forma automática.',
        }
      : {
          ...brief,
          headline: `Learning ${focusDef.display} (${formatCodePretty(focusDef.code)} · “${cues.chant}”)`,
          tip: 'Blended into this round alongside familiar letters so the rhythm settles into muscle memory.',
        };
  }

  if (brief.kind === 'recover' && focusDef) {
    const pct = brief.confidencePct ?? 0;
    return uiLang === 'es'
      ? {
          ...brief,
          headline: `Refrescando ${focusDef.display} (${pct}%)`,
          tip: 'Ya estuvo en la zona verde y bajó un poco — una ronda corta lo devuelve a su sitio.',
        }
      : {
          ...brief,
          headline: `Refreshing ${focusDef.display} (${pct}%)`,
          tip: 'Already mastered earlier, just a bit rusty — a quick warm-up brings it right back.',
        };
  }

  if (brief.kind === 'weak-bigram' && brief.bigramPair) {
    return uiLang === 'es'
      ? {
          ...brief,
          headline: `Reforzando la transición «${brief.bigramPair}»`,
          tip: `Este par frenaba el ritmo (${brief.bigramMs ?? 0} ms) — ya está incluido en esta ronda.`,
        }
      : {
          ...brief,
          headline: `Smoothing out “${brief.bigramPair}”`,
          tip: `This letter transition slowed your pace (${brief.bigramMs ?? 0} ms) — woven into this round.`,
        };
  }

  if (brief.kind === 'focus-boost' && focusDef) {
    const pct = brief.confidencePct ?? 0;
    return uiLang === 'es'
      ? {
          ...brief,
          headline: `Foco en ${focusDef.display} (confianza ${pct}%)`,
          tip: `${focusDef.display} aparece en cada grupo. Un último empujón hasta el 80% abre la siguiente letra.`,
        }
      : {
          ...brief,
          headline: `Focus on ${focusDef.display} (${pct}% confidence)`,
          tip: `${focusDef.display} appears in every group — one steady push to 80% unlocks the next letter.`,
        };
  }

  return uiLang === 'es'
    ? {
        ...brief,
        headline: 'Flujo tranquilo con letras conocidas',
        tip: 'Consolidamos la memoria auditiva — el ritmo ya sale casi solo.',
      }
    : {
        ...brief,
        headline: 'Steady flow on familiar letters',
        tip: 'Reinforcing auditory muscle memory — the rhythm is starting to click naturally.',
      };
}

export function pickLocalizedPraise(
  uiLang: UiLanguage,
  params: {
    unlockedChar: string | null;
    newlyMastered: string[];
    topDeltaChar: string | null;
    topDeltaVal: number;
    accuracyRatio: number;
    roundsCompleted: number;
  },
): string {
  const { unlockedChar, newlyMastered, topDeltaChar, topDeltaVal, accuracyRatio, roundsCompleted } =
    params;

  if (uiLang === 'ru') {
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

  if (uiLang === 'es') {
    if (unlockedChar) {
      return `Gran avance — se ha desbloqueado ${unlockedChar}. Las letras anteriores ya salen en automático.`;
    }
    if (newlyMastered.length > 0) {
      return `¡Genial! ${newlyMastered[0]} pasó a la zona verde (≥ 80%) y ya no necesita pistas.`;
    }
    if (topDeltaChar && topDeltaVal >= 0.1) {
      return `Gran salto en ${topDeltaChar} (+${Math.round(topDeltaVal * 100)}%) — el oído ya captó su ritmo.`;
    }
    if (accuracyRatio >= 0.99) {
      const cleanVariants = [
        'Señal limpia — ni un solo tropiezo en toda la ronda.',
        '100% de acierto: oído y dedos en perfecta sincronía.',
        'Ronda impecable — así se construye la memoria muscular.',
      ];
      return cleanVariants[roundsCompleted % cleanVariants.length];
    }
    if (accuracyRatio >= 0.8) {
      return 'Buen ritmo y precisión constante — acercándonos a la siguiente letra.';
    }
    return 'Combinación exigente — la siguiente ronda ya se adaptó para hacerla más llevadera.';
  }

  // English
  if (unlockedChar) {
    return `Solid step forward — unlocked ${unlockedChar}! Your earlier letters are running on autopilot.`;
  }
  if (newlyMastered.length > 0) {
    return `Nice! ${newlyMastered[0]} reached the green zone (≥ 80%) and no longer needs hints.`;
  }
  if (topDeltaChar && topDeltaVal >= 0.1) {
    return `Big jump on ${topDeltaChar} (+${Math.round(topDeltaVal * 100)}%) — your ear locked onto its rhythm.`;
  }
  if (accuracyRatio >= 0.99) {
    const cleanVariants = [
      'Clean copy — not a single slip across the whole round!',
      '100% accuracy: ears and hands working in sync.',
      'Flawless short set — that is how muscle memory sticks.',
    ];
    return cleanVariants[roundsCompleted % cleanVariants.length];
  }
  if (accuracyRatio >= 0.8) {
    return 'Calm pace and steady accuracy — heading straight for the next letter.';
  }
  return 'Tricky mix — the next short round is already tuned to make it smoother.';
}

export interface Translations {
  appTitle: string;
  brand: string;
  unitMs: string;
  unitHz: string;
  unitSec: string;
  keySpace: string;
  customPhraseDone: string;

  header: {
    alphabetEn: string;
    alphabetRu: string;
    includeDigits: string;
    tabs: {
      train: string;
      radio: string;
      studio: string;
      reference: string;
      stats: string;
    };
    muteSound: string;
    unmuteSound: string;
    themeSystem: string;
    themeDark: string;
    themeLight: string;
    themeTitle: (mode: ThemeMode, isDark: boolean) => string;
    languageLabel: string;
    settingsTitle: string;
    oneDotMs: (ms: number) => string;
    appearance: string;
    charSpeedKoch: string;
    farnsworthPause: string;
    toneFreq: string;
    hintsAndChants: string;
    hintAdaptive: string;
    hintAlways: string;
    hintHidden: string;
    keyThreshold: string;
    keyCommitPause: string;
  };

  modeSelector: {
    inOneLevel: string;
    modes: Record<TrainingMode, { label: string; desc: string }>;
    mustKeepOne: string;
    removeMode: (label: string) => string;
    addMode: (label: string) => string;
    bySymbol: string;
    byWord: string;
    byWordTitle: string;
  };

  alphabetBar: {
    title: string;
    unlockedOf: (unlocked: number, total: number) => string;
    mastered: string;
    untilUnlock: string;
    estRounds: (n: number) => string;
    legendWeak: string;
    legendLearning: string;
    legendMastered: string;
    tileLocked: string;
    callword: string;
    latinTwin: string;
    ruTwin: string;
    memoryCueLabel: string;
    listen: string;
    setFocus: string;
    unlockUpTo: string;
    close: string;
    confidence: string;
    attempts: string;
    correct: string;
    avgTime: string;
    confusedWith: string;
    lockedHint: string;
  };

  rhythmStrip: {
    hintsHidden: string;
    masteredAudioOnly: (pct: number) => string;
    hintFreeZone: (pct: number) => string;
    showOnce: string;
    fadeLabel: string;
    fullLabel: string;
    replayTitle: string;
    replay: string;
  };

  trainer: {
    modeShort: Record<TrainingMode, string>;
    introMulti: (stages: string) => string;
    introListen: string;
    introRead: string;
    introKey: string;
    unlockBannerTitle: string;
    listenBtn: string;
    hideBtn: string;
    roundDoneDefault: string;
    noSpeedTimer: string;
    focusLabel: string;
    streakLabel: (n: number) => string;
    speedSpark: (ms: number) => string;
    targetedBadge: string;
    customBadge: (title: string) => string;
    customFallbackTitle: string;
    closeGuide: string;
    closeGuideTitle: string;
    guideBtn: string;
    guideBtnTitle: string;
    hintBtn: string;
    hintBtnTitle: string;
    restartCustom: string;
    newRound: string;
    restartCustomTitle: string;
    newRoundTitle: string;
    compareLabel: string;
    guideBadge: string;
    starterBadge: string;
    newLetterBadge: (ch: string) => string;
    guideHeading: string;
    starterHeading: string;
    newLetterHeading: (ch: string) => string;
    shortSignal: string;
    longSignal: string;
    rhythmLabel: string;
    previewBtn: string;
    mech1Title: string;
    mech1Desc: string;
    mech2Title: string;
    mech2Desc: string;
    mech3Title: string;
    mech3Desc: string;
    backToTraining: string;
    startTraining: string;
    introFooterPre: string;
    introFooterPost: string;
    audioUnlockBanner: string;
    enableSound: string;
    actionListenWord: string;
    actionListenSingle: string;
    actionRead: string;
    actionKeyPre: string;
    actionKeyPost: string;
    replayGroup: string;
    replaySignal: string;
    soundHint: string;
    listenSample: string;
    feedbackGentle: (ch: string) => string;
    feedbackWrongNamed: (typed: string, typedCode: string, isListen: boolean, expected: string, expectedCode: string) => string;
    feedbackWrongShort: (expected: string, expectedCode: string) => string;
    feedbackKeyGentle: (ch: string, code: string) => string;
    feedbackKeyWrongNamed: (code: string, matched: string, expected: string, expectedCode: string) => string;
    feedbackKeyUnknown: (code: string, expected: string, expectedCode: string) => string;
    idleListen: string;
    idleReadPre: string;
    idleReadPost: string;
    idleKeyPre: string;
    idleKeyMid: string;
    idleKeyPost: string;
    yourRhythm: string;
    waitingSignal: string;
    erase: string;
    submitKey: string;
    keyPressDuration: string;
    keyDash: string;
    keyDot: string;
    keyThreshold: (ms: number) => string;
    autoCommitPause: string;
    straightKeyBtn: string;
    dotBtn: string;
    dashBtn: string;
    keypadCustomHint: string;
    keypadRegularHint: string;
  };

  radio: {
    title: string;
    subtitle: string;
    inventoryWords: (unlocked: number, words: number) => string;
    inventoryPhrases: (phrases: number) => string;
    twoLettersTip: string;
    messageType: string;
    formatOptions: {
      auto: { label: string; hint: string };
      word: { label: string; hint: string };
      phrase: { label: string; hint: string };
      message: { label: string; hint: string };
    };
    unavailableFormat: string;
    messagesPerSession: string;
    etherNoise: string;
    charSpeed: string;
    farnsworthPause: string;
    sessionDoneBanner: (target: number, exact: number, avgAcc: number | null) => string;
    newSession: string;
    messageOf: (cur: number, target: number) => string;
    messageNum: (cur: number) => string;
    exactCount: string;
    avgAccuracy: string;
    slowerBtn: string;
    slowerTitle: string;
    anotherBtn: string;
    stopBtn: string;
    playBtn: string;
    wordCount: (n: number) => string;
    cellsAriaLabel: string;
    cellAriaLabel: (wordNum: number, charNum: number) => string;
    checkBtn: string;
    clearBtn: string;
    clearTitle: string;
    revealBtn: string;
    nextBtn: string;
    shortcutPlay: string;
    shortcutErase: string;
    shortcutSkip: string;
    shortcutNextWord: string;
    shortcutEnter: string;
    shortcutAnyLayout: string;
    resultClean: string;
    resultRevealed: string;
    resultAccuracy: (pct: number, matched: number, total: number) => string;
    playWordTitle: (word: string) => string;
    typedLabel: string;
  };

  studio: {
    title: string;
    subtitle: string;
    presets: { label: string; text: string }[];
    placeholder: string;
    unsupportedChars: string;
    stopBtn: string;
    playBtn: string;
    loopBtn: string;
    loopTitle: string;
    charsCount: (n: number) => string;
    timbreLabel: string;
    timbres: Record<MorseTimbre, { label: string; hint: string }>;
    speedLabel: string;
    pitchLabel: string;
    etherNoiseWav: string;
    emptySheet: string;
    listenCharTitle: (ch: string) => string;
    copiedBtn: string;
    copyCodeBtn: string;
    downloadWavBtn: string;
    trainPhraseBtn: string;
  };

  reference: {
    treeTitle: string;
    treeSubtitle: string;
    treeStart: string;
    treeDot: string;
    treeDash: string;
    treeNoteRu: string;
    treeNoteEn: string;
    tableTitle: string;
    searchPlaceholder: string;
    filterAll: string;
    filterUnlocked: string;
    filterDigits: string;
    locked: string;
    callwordPrefix: string;
    latinPrefix: string;
    ruPrefix: string;
    historyTitle: string;
    historyBody: string;
  };

  stats: {
    unlockedSymbols: string;
    roundsCompleted: string;
    avgConfidence: string;
    unlockThreshold: (pct: number) => string;
    accuracy: string;
    totalAttempts: string;
    avgReaction: string;
    speedGoal: string;
    weakSpotsTitle: string;
    weakSpotsDesc: string;
    trainWeakBtn: string;
    oftenConfused: string;
    noConfusions: string;
    confusedArrow: string;
    weakBigrams: string;
    noBigrams: string;
    errorsLabel: string;
    perSymbolTitle: string;
    noAttempts: string;
    exportJson: string;
    importJson: string;
    importUnsupported: string;
    importReadError: string;
    resetBtn: (alphabetName: string) => string;
    confirmReset: string;
    confirmResetYes: string;
    cancel: string;
  };
}

const RU_TRANSLATIONS: Translations = {
  appTitle: 'Морзе — адаптивный тренажёр азбуки Морзе',
  brand: 'Морзе',
  unitMs: 'мс',
  unitHz: 'Гц',
  unitSec: 'сек',
  keySpace: 'Пробел',
  customPhraseDone:
    'Фраза пройдена! Можно закрепить её ещё раз или нажать «Свой текст ×» для возврата к курсу.',

  header: {
    alphabetEn: 'Латиница',
    alphabetRu: 'Русский',
    includeDigits: '+ Цифры 0–9',
    tabs: {
      train: 'Тренировка',
      radio: 'Эфир',
      studio: 'Свой текст',
      reference: 'Справочник',
      stats: 'Статистика',
    },
    muteSound: 'Выключить звук',
    unmuteSound: 'Включить звук',
    themeSystem: 'Система',
    themeDark: 'Тёмная',
    themeLight: 'Светлая',
    themeTitle: (mode, isDark) =>
      mode === 'system'
        ? `Тема: как в системе (${isDark ? 'тёмная' : 'светлая'})`
        : mode === 'dark'
          ? 'Тема: тёмная'
          : 'Тема: светлая',
    languageLabel: 'Язык интерфейса',
    settingsTitle: 'Параметры курса',
    oneDotMs: (ms) => `1 точка = ${ms} мс`,
    appearance: 'Оформление',
    charSpeedKoch: 'Скорость знака (Кох)',
    farnsworthPause: 'Пауза между знаками (Фарнсворт)',
    toneFreq: 'Частота тона',
    hintsAndChants: 'Подсказки и напевы',
    hintAdaptive: 'Адаптивно',
    hintAlways: 'Всегда',
    hintHidden: 'Скрыть',
    keyThreshold: 'Граница точка / тире (прямой ключ)',
    keyCommitPause: 'Пауза фиксации буквы при передаче',
  },

  modeSelector: {
    inOneLevel: 'В одном уровне:',
    modes: {
      listen: { label: 'Приём на слух', desc: 'Сигнал → буква' },
      read: { label: 'Чтение глазами', desc: 'Точки-тире → буква' },
      key: { label: 'Передача ключом', desc: 'Буква → ритм' },
    },
    mustKeepOne: 'Должен остаться хотя бы один выбранный способ',
    removeMode: (label) => `Убрать «${label}» из уровня`,
    addMode: (label) => `Включить «${label}» в уровень`,
    bySymbol: 'По знаку',
    byWord: 'Словами (без таймера)',
    byWordTitle: 'Целая группа звучит разом — оценивается только точность, скорость не штрафуется',
  },

  alphabetBar: {
    title: 'Шкала знаков',
    unlockedOf: (u, t) => `Открыто ${u} из ${t}`,
    mastered: 'Освоено',
    untilUnlock: 'До открытия',
    estRounds: (n) =>
      `~${n} ${n === 1 ? 'раунд' : n <= 4 ? 'раунда' : 'раундов'}`,
    legendWeak: 'учу (<40%)',
    legendLearning: 'крепнет (40–79%)',
    legendMastered: 'освоено (≥80%)',
    tileLocked: 'закрыта',
    callword: 'Радиослово:',
    latinTwin: 'Латинский двойник:',
    ruTwin: 'Русский аналог:',
    memoryCueLabel: 'Подсказка:',
    listen: 'Прослушать',
    setFocus: 'Сделать фокусной',
    unlockUpTo: 'Открыть до этого знака',
    close: 'Закрыть',
    confidence: 'Уверенность:',
    attempts: 'Попыток:',
    correct: 'верно',
    avgTime: 'Среднее время:',
    confusedWith: 'Путается с:',
    lockedHint:
      'Знак ещё закрыт — откроется автоматически, когда открытые знаки достигнут 80%',
  },

  rhythmStrip: {
    hintsHidden: 'Подсказки скрыты · ориентируйся на слух',
    masteredAudioOnly: (pct) => `Знак освоен (${pct}%) · остаётся только звук`,
    hintFreeZone: (pct) => `Без подсказок (${pct}%) · доводим до автоматизма`,
    showOnce: 'Показать (?)',
    fadeLabel: 'Контур ритма:',
    fullLabel: 'Ритм сигнала:',
    replayTitle: 'Повторить звук (Пробел)',
    replay: 'Повторить',
  },

  trainer: {
    modeShort: { listen: 'На слух', read: 'Глазами', key: 'Ключом' },
    introMulti: (stages) =>
      `Нажми на карточки ниже (или на эти буквы на клавиатуре), чтобы послушать ритм — описание останется на месте. Когда будешь готов, жми «Начать тренировку»: внутри одного уровня по очереди пройдут выбранные этапы (${stages}).`,
    introListen:
      'Нажми на карточки ниже (или на эти буквы на клавиатуре), чтобы послушать ритм — описание останется на месте. Когда будешь готов, жми «Начать тренировку»: прозвучит сигнал, а ты просто нажмёшь нужную букву.',
    introRead:
      'Посмотри на точки и тире на карточках ниже (кликни, чтобы услышать их). Когда будешь готов, жми «Начать тренировку»: читай подсвеченные точки-тире и нажимай нужную букву.',
    introKey:
      'Послушай ритм карточек ниже, затем жми «Начать тренировку»: передавай подсвеченную букву коротким/длинным нажатием Пробела или кнопками F (·) и J (−).',
    unlockBannerTitle: 'Новый уровень! Открыт знак',
    listenBtn: 'Послушать',
    hideBtn: 'Скрыть',
    roundDoneDefault: 'Раунд завершён!',
    noSpeedTimer: 'без учёта скорости',
    focusLabel: 'Фокус:',
    streakLabel: (n) => `Поток ×${n}`,
    speedSpark: (ms) => `⚡ быстрее себя (${ms} мс)`,
    targetedBadge: 'Прицельно: слабые места ×',
    customBadge: (title) => `Свой текст: «${title}» ×`,
    customFallbackTitle: 'фраза',
    closeGuide: 'Закрыть памятку',
    closeGuideTitle: 'Вернуться к текущему раунду (Esc)',
    guideBtn: 'Памятка',
    guideBtnTitle: 'Открыть памятку и послушать знаки текущего раунда',
    hintBtn: 'Подсказка (?)',
    hintBtnTitle: 'Показать код и напев (?)',
    restartCustom: 'Сначала',
    newRound: 'Другой раунд',
    restartCustomTitle: 'Начать фразу с начала',
    newRoundTitle: 'Сгенерировать новый короткий раунд',
    compareLabel: 'Сравнить:',
    guideBadge: 'Памятка · знаки текущего раунда',
    starterBadge: 'Быстрый старт · первые 2 знака',
    newLetterBadge: (ch) => `Новый знак в курсе: ${ch}`,
    guideHeading: 'Послушай знаки и возвращайся в раунд',
    starterHeading: 'Два базовых звука: точка (·) и тире (−)',
    newLetterHeading: (ch) => `Знакомимся с буквой ${ch}`,
    shortSignal: 'Короткий сигнал',
    longSignal: 'Длинный сигнал',
    rhythmLabel: 'Ритм',
    previewBtn: 'Послушать',
    mech1Title: '1. По одному новому знаку',
    mech1Desc: 'Следующая буква откроется сама, когда открытые дойдут до 80%.',
    mech2Title: '2. Подсказки исчезают сами',
    mech2Desc: 'Пока знак новый, видны точки-тире и напев; по мере запоминания они затухают.',
    mech3Title: '3. Сложное возвращается мягко',
    mech3Desc: 'Путаемые пары и слабые буквы чаще попадают в следующие короткие уровни.',
    backToTraining: 'Вернуться к тренировке',
    startTraining: 'Начать тренировку',
    introFooterPre: 'Можно нажимать',
    introFooterPost: 'или буквы на клавиатуре, чтобы послушать знаки ещё раз',
    audioUnlockBanner:
      'Браузер ждёт клика, чтобы включить звук. Нажми кнопку или Пробел — и сигнал зазвучит.',
    enableSound: 'Включить звук',
    actionListenWord: 'Слушай группу целиком и вводи буквы · здесь важна только точность',
    actionListenSingle: 'Слушай сигнал и нажми нужную букву',
    actionRead: 'Расшифруй подсвеченные точки-тире и нажми букву',
    actionKeyPre: 'Передай букву',
    actionKeyPost: 'ключом',
    replayGroup: 'Повторить группу',
    replaySignal: 'Повторить сигнал',
    soundHint: 'Озвучить знак',
    listenSample: 'Послушать образец',
    feedbackGentle: (ch) =>
      `Спокойно — похожие знаки сперва путаются. Подсказка открыта на кнопках ниже, нажми «${ch}»`,
    feedbackWrongNamed: (typed, typedCode, isListen, expected, expectedCode) =>
      `Нажато ${typed} (${typedCode}), ${isListen ? 'а сейчас звучит' : 'а нужен знак'} ${expected} (${expectedCode})`,
    feedbackWrongShort: (expected, expectedCode) => `Не совсем: это ${expected} (${expectedCode})`,
    feedbackKeyGentle: (ch, code) =>
      `Почти! Ориентируйся на капсулы ритма выше — нужно «${ch}» (${code})`,
    feedbackKeyWrongNamed: (code, matched, expected, expectedCode) =>
      `Получилось ${code} («${matched}»), а нужно «${expected}» (${expectedCode})`,
    feedbackKeyUnknown: (code, expected, expectedCode) =>
      `Код ${code} не подошёл. Попробуй «${expected}» (${expectedCode})`,
    idleListen: 'Нажимай букву на клавиатуре (раскладка любая) или кликни по кнопке ниже',
    idleReadPre: 'Вводи букву с клавиатуры или кликай ниже ·',
    idleReadPost: 'озвучить подсказку',
    idleKeyPre: 'Удерживай',
    idleKeyMid: '(коротко = ·, длинно = −) или жми',
    idleKeyPost: '',
    yourRhythm: 'Твой ритм:',
    waitingSignal: 'ожидание сигнала…',
    erase: 'Стереть',
    submitKey: 'Отправить (Enter)',
    keyPressDuration: 'Длительность нажатия ключа',
    keyDash: 'ТИРЕ (−)',
    keyDot: 'ТОЧКА (·)',
    keyThreshold: (ms) => `порог ${ms} мс`,
    autoCommitPause: 'Автофиксация по паузе',
    straightKeyBtn: 'Ключ (Пробел)',
    dotBtn: 'Точка (F / .)',
    dashBtn: 'Тире (J / -)',
    keypadCustomHint: 'Выбери букву (подсказки · − исчезают сами, когда знак запомнится)',
    keypadRegularHint:
      'Выбери подходящую букву (подсказки · − на кнопках исчезнут, когда запомнишь знак)',
  },

  radio: {
    title: 'Эфир — симулятор приёма сообщений',
    subtitle:
      'Осмысленные слова и фразы звучат целиком только из открытых букв. Печатай прямо в ячейки — без учёта скорости и без влияния на статистику курса.',
    inventoryWords: (u, w) => `Из ${u} открытых букв: ${w} слов`,
    inventoryPhrases: (p) => `${p} фраз`,
    twoLettersTip:
      'Сейчас открыто только 2 буквы — полноценные слова (например, EAT, TEA) появятся сразу после открытия 3-й буквы, а фразы вроде MEET ME AT NINE — с ростом алфавита. Можно уже попробовать короткие сигналы или открыть нужные буквы кликом по шкале выше.',
    messageType: 'Тип сообщений',
    formatOptions: {
      auto: { label: 'Авто', hint: 'Длина растёт вместе с открытыми буквами' },
      word: { label: 'Слова', hint: 'По 1 осмысленному слову' },
      phrase: { label: 'Фразы', hint: 'Короткие фразы из 2–3 слов' },
      message: { label: 'Радиограммы', hint: 'Сообщения из 4–6 слов' },
    },
    unavailableFormat: 'Откроется, когда будет доступно больше букв',
    messagesPerSession: 'Сообщений в сеансе',
    etherNoise: 'Шум эфира',
    charSpeed: 'Скорость знака',
    farnsworthPause: 'Пауза между буквами (Фарнсворт)',
    sessionDoneBanner: (target, exact, avgAcc) =>
      `Сеанс из ${target} сообщений завершён! Точно принято: ${exact} из ${target}${avgAcc !== null ? ` · средняя точность ${avgAcc}%` : ''}.`,
    newSession: 'Новый сеанс',
    messageOf: (cur, target) => `Сообщение ${cur} / ${target}`,
    messageNum: (cur) => `Сообщение #${cur}`,
    exactCount: 'Точно:',
    avgAccuracy: 'Средняя точность:',
    slowerBtn: 'Медленнее (−2 WPM)',
    slowerTitle: 'Уменьшить скорость на 2 WPM, увеличить паузу и переслушать',
    anotherBtn: 'Другое',
    stopBtn: 'Стоп',
    playBtn: 'Слушать сообщение',
    wordCount: (n) => `${n} ${n === 1 ? 'слово' : n <= 4 ? 'слова' : 'слов'}`,
    cellsAriaLabel: 'Ячейки для ввода сообщения',
    cellAriaLabel: (w, c) => `Слово ${w}, буква ${c}`,
    checkBtn: 'Проверить',
    clearBtn: 'Очистить',
    clearTitle: 'Очистить все ячейки',
    revealBtn: 'Ответ',
    nextBtn: 'Дальше',
    shortcutPlay: 'слушать / стоп',
    shortcutErase: 'стереть',
    shortcutSkip: 'пропустить букву',
    shortcutNextWord: 'следующее слово',
    shortcutEnter: 'проверить и дальше',
    shortcutAnyLayout: 'раскладка любая',
    resultClean: 'Чистый приём — 100%!',
    resultRevealed: 'Расшифровка передачи (нажми на любое слово, чтобы переслушать):',
    resultAccuracy: (pct, m, t) => `Точность приёма: ${pct}% (совпало ${m} из ${t})`,
    playWordTitle: (word) => `Послушать слово «${word}»`,
    typedLabel: 'введено:',
  },

  studio: {
    title: 'Студия своего текста и .WAV',
    subtitle:
      'Введи фразу на латинице или кириллице — слушай в реальном времени, скачивай чистый .wav для музыки, видео или арт-проектов и отрабатывай свой текст в тренажёре.',
    presets: [
      { label: 'SOS', text: 'SOS' },
      { label: 'CQ Радио', text: 'CQ DE MORSE K' },
      { label: 'Худож. (EN)', text: 'STAY CURIOUS 73' },
      { label: 'Худож. (RU)', text: 'СВЕТИ ВСЕГДА' },
      { label: 'Эфир', text: 'ТИШИНА В ЭФИРЕ 73' },
    ],
    placeholder: 'Например: STAY CURIOUS 73 или СВЕТИ ВСЕГДА...',
    unsupportedChars: 'Пропущены символы без стандартного кода Морзе:',
    stopBtn: 'Стоп',
    playBtn: 'Слушать',
    loopBtn: 'Повтор',
    loopTitle: 'Повторять фразу по кругу',
    charsCount: (n) => `${n} зн.`,
    timbreLabel: 'Тембр:',
    timbres: {
      sine: { label: 'Чистый тон', hint: 'Классический радиосигнал' },
      warm: { label: 'Тёплый', hint: 'Мягкие гармоники' },
      beacon: { label: 'Маяк', hint: 'Кристальный колокольный оттенок' },
    },
    speedLabel: 'Скорость',
    pitchLabel: 'Высота тона',
    etherNoiseWav: 'Шум эфира в .WAV',
    emptySheet: 'Введи текст выше, чтобы увидеть и услышать ритм точек и тире.',
    listenCharTitle: (ch) => `Послушать ${ch}`,
    copiedBtn: 'Скопировано',
    copyCodeBtn: 'Копировать · −',
    downloadWavBtn: 'Скачать .WAV',
    trainPhraseBtn: 'Тренироваться на этом тексте',
  },

  reference: {
    treeTitle: 'Дихотомическое дерево Морзе',
    treeSubtitle:
      'От корня влево ведёт короткая точка (·), вправо — длинное тире (−). Нажми любой узел, чтобы услышать знак и подсветить маршрут.',
    treeStart: 'СТАРТ',
    treeDot: '← · точка',
    treeDash: 'тире − →',
    treeNoteRu:
      'Примечание: 5-элементные знаки (Э ··−··, Ъ −−·−− и цифры 0–9) продолжают дерево на 5-м уровне и приведены в таблице ниже.',
    treeNoteEn:
      'Примечание: цифры 0–9 состоят из 5 элементов, продолжают дерево на 5-м уровне и приведены в таблице ниже.',
    tableTitle: 'Таблица знаков и напевов',
    searchPlaceholder: 'Буква, код или напев...',
    filterAll: 'Все',
    filterUnlocked: 'Открытые',
    filterDigits: 'Цифры',
    locked: 'закрыта',
    callwordPrefix: 'ICAO:',
    latinPrefix: 'Лат.',
    ruPrefix: 'Рус.',
    historyTitle: 'Краткая история кода и русских напевов',
    historyBody:
      'У истоков электрического телеграфа стоит Павел Шиллинг, показавший в Санкт-Петербурге в 1832 году первый действующий электромагнитный телеграф. Вдохновившись этими опытами, Сэмюэл Морзе и Альфред Вейл в 1837–1844 годах создали американский точечно-тиресный код, который в 1848 году доработал немецкий инженер Фридрих Гёрке. В 1856 году в России утвердили кириллический табель, сопоставив русские буквы с близкими по звучанию латинскими, а в отечественной школе радистов родились «напевы» — словесные ритмы, позволяющие слышать букву целиком как мелодию, не считая точки и тире.',
  },

  stats: {
    unlockedSymbols: 'Открыто знаков',
    roundsCompleted: 'Раундов пройдено:',
    avgConfidence: 'Средняя уверенность',
    unlockThreshold: (pct) => `Порог открытия нового: ${pct}%`,
    accuracy: 'Точность',
    totalAttempts: 'Всего попыток:',
    avgReaction: 'Среднее время отклика',
    speedGoal: 'Цель для 100%: ≤ 1250 мс',
    weakSpotsTitle: 'Слабые места и путаемые пары',
    weakSpotsDesc:
      'Тренажёр автоматически чаще подмешивает эти знаки и связки, но можно запустить отдельный прицельный раунд.',
    trainWeakBtn: 'Тренировать слабые места',
    oftenConfused: 'Часто путаются',
    noConfusions: 'Пока устойчивых путаниц не замечено — продолжай заниматься.',
    confusedArrow: '→ путается с',
    weakBigrams: 'Сложные переходы (биграммы)',
    noBigrams: 'Данных по переходам пока немного — статистика появится после нескольких раундов.',
    errorsLabel: 'ошибок',
    perSymbolTitle: 'Прогресс по каждому открытому знаку',
    noAttempts: 'нет попыток',
    exportJson: 'Экспорт JSON',
    importJson: 'Импорт JSON',
    importUnsupported: 'Неподдерживаемый формат файла',
    importReadError: 'Ошибка чтения файла',
    resetBtn: (alpha) => `Сбросить прогресс (${alpha})`,
    confirmReset: 'Точно сбросить?',
    confirmResetYes: 'Да, сбросить',
    cancel: 'Отмена',
  },
};

const EN_TRANSLATIONS: Translations = {
  appTitle: 'Morse — Adaptive Morse Code Trainer',
  brand: 'Morse',
  unitMs: 'ms',
  unitHz: 'Hz',
  unitSec: 's',
  keySpace: 'Space',
  customPhraseDone:
    'Phrase complete! Practice it again or click “Custom text ×” to return to the adaptive course.',

  header: {
    alphabetEn: 'Latin',
    alphabetRu: 'Cyrillic',
    includeDigits: '+ Digits 0–9',
    tabs: {
      train: 'Practice',
      radio: 'Radio',
      studio: 'Custom Text',
      reference: 'Reference',
      stats: 'Stats',
    },
    muteSound: 'Mute sound',
    unmuteSound: 'Unmute sound',
    themeSystem: 'System',
    themeDark: 'Dark',
    themeLight: 'Light',
    themeTitle: (mode, isDark) =>
      mode === 'system'
        ? `Theme: system (${isDark ? 'dark' : 'light'})`
        : mode === 'dark'
          ? 'Theme: dark'
          : 'Theme: light',
    languageLabel: 'Interface language',
    settingsTitle: 'Course Settings',
    oneDotMs: (ms) => `1 dot = ${ms} ms`,
    appearance: 'Appearance',
    charSpeedKoch: 'Character speed (Koch)',
    farnsworthPause: 'Spacing pause (Farnsworth)',
    toneFreq: 'Tone pitch',
    hintsAndChants: 'Hints & rhythm cues',
    hintAdaptive: 'Adaptive',
    hintAlways: 'Always',
    hintHidden: 'Hidden',
    keyThreshold: 'Dot / dash cutoff (straight key)',
    keyCommitPause: 'Auto-commit pause when keying',
  },

  modeSelector: {
    inOneLevel: 'In each round:',
    modes: {
      listen: { label: 'Copy by ear', desc: 'Sound → letter' },
      read: { label: 'Read by sight', desc: 'Dots & dashes → letter' },
      key: { label: 'Send with key', desc: 'Letter → rhythm' },
    },
    mustKeepOne: 'Keep at least one active mode',
    removeMode: (label) => `Remove “${label}” from round`,
    addMode: (label) => `Include “${label}” in round`,
    bySymbol: 'By letter',
    byWord: 'Whole words (untimed)',
    byWordTitle: 'Plays a whole group at once — graded on accuracy only, zero speed penalty',
  },

  alphabetBar: {
    title: 'Character Ladder',
    unlockedOf: (u, t) => `Unlocked ${u} of ${t}`,
    mastered: 'Mastered',
    untilUnlock: 'Next unlock',
    estRounds: (n) => `~${n} ${n === 1 ? 'round' : 'rounds'}`,
    legendWeak: 'learning (<40%)',
    legendLearning: 'building (40–79%)',
    legendMastered: 'mastered (≥80%)',
    tileLocked: 'locked',
    callword: 'NATO/ICAO:',
    latinTwin: 'Latin twin:',
    ruTwin: 'Cyrillic twin:',
    memoryCueLabel: 'Rhythm cue:',
    listen: 'Listen',
    setFocus: 'Focus on this',
    unlockUpTo: 'Unlock up to here',
    close: 'Close',
    confidence: 'Confidence:',
    attempts: 'Attempts:',
    correct: 'correct',
    avgTime: 'Avg reaction:',
    confusedWith: 'Confused with:',
    lockedHint: 'Locked — unlocks automatically once all unlocked letters reach 80%',
  },

  rhythmStrip: {
    hintsHidden: 'Hints hidden · rely on your ear',
    masteredAudioOnly: (pct) => `Mastered (${pct}%) · audio only`,
    hintFreeZone: (pct) => `Hint-free zone (${pct}%) · locking in reflex`,
    showOnce: 'Peek (?)',
    fadeLabel: 'Rhythm contour:',
    fullLabel: 'Signal rhythm:',
    replayTitle: 'Replay sound (Space)',
    replay: 'Replay',
  },

  trainer: {
    modeShort: { listen: 'By ear', read: 'By sight', key: 'Telegraph key' },
    introMulti: (stages) =>
      'Click the cards below (or press those letters on your keyboard) to hear the rhythm — this card stays put until you start. When ready, press “Start practice”: each round steps through your selected stages (' +
      stages +
      ').',
    introListen:
      'Click the cards below (or press those letters on your keyboard) to hear the rhythm — this card stays put until you start. When ready, press “Start practice”: hear the signal and press the matching letter.',
    introRead:
      'Look at the dots and dashes below (click to hear them). When ready, press “Start practice”: read the highlighted dots and dashes and press the matching letter.',
    introKey:
      'Listen to the rhythm cards below, then press “Start practice”: send each highlighted letter by holding Space (short = dot, long = dash) or tapping F (·) and J (−).',
    unlockBannerTitle: 'Level up! Unlocked',
    listenBtn: 'Listen',
    hideBtn: 'Dismiss',
    roundDoneDefault: 'Round complete!',
    noSpeedTimer: 'untimed',
    focusLabel: 'Focus:',
    streakLabel: (n) => `Flow ×${n}`,
    speedSpark: (ms) => `⚡ faster than avg (${ms} ms)`,
    targetedBadge: 'Targeted: weak spots ×',
    customBadge: (title) => `Custom text: “${title}” ×`,
    customFallbackTitle: 'phrase',
    closeGuide: 'Close guide',
    closeGuideTitle: 'Return to current round (Esc)',
    guideBtn: 'Guide',
    guideBtnTitle: 'Open quick guide and preview this round’s letters',
    hintBtn: 'Hint (?)',
    hintBtnTitle: 'Reveal code and rhythm (?)',
    restartCustom: 'Restart',
    newRound: 'New round',
    restartCustomTitle: 'Restart custom phrase from the beginning',
    newRoundTitle: 'Generate a new short round',
    compareLabel: 'Compare:',
    guideBadge: 'Quick guide · letters in this round',
    starterBadge: 'Quick start · first 2 letters',
    newLetterBadge: (ch) => `New letter unlocked: ${ch}`,
    guideHeading: 'Listen to the rhythms and jump back in',
    starterHeading: 'Two core sounds: dot (·) and dash (−)',
    newLetterHeading: (ch) => `Meet letter ${ch}`,
    shortSignal: 'Short pulse',
    longSignal: 'Long pulse',
    rhythmLabel: 'Rhythm',
    previewBtn: 'Listen',
    mech1Title: '1. One letter at a time',
    mech1Desc: 'The next character unlocks automatically once your active ones reach 80%.',
    mech2Title: '2. Hints fade on their own',
    mech2Desc: 'New letters show dots, dashes and chants; they fade away as reflex builds.',
    mech3Title: '3. Tricky pairs come back gently',
    mech3Desc: 'Confused pairs and rusty letters appear more often in upcoming short rounds.',
    backToTraining: 'Back to practice',
    startTraining: 'Start practice',
    introFooterPre: 'Press',
    introFooterPost: 'or letter keys anytime to replay these signals',
    audioUnlockBanner:
      'Your browser needs one click to enable audio. Press the button or Space to hear the signal.',
    enableSound: 'Enable sound',
    actionListenWord: 'Listen to the whole group and type the letters · accuracy only',
    actionListenSingle: 'Listen to the signal and press the matching letter',
    actionRead: 'Read the highlighted dots and dashes and press the letter',
    actionKeyPre: 'Send letter',
    actionKeyPost: 'with the key',
    replayGroup: 'Replay group',
    replaySignal: 'Replay signal',
    soundHint: 'Play sound',
    listenSample: 'Hear example',
    feedbackGentle: (ch) =>
      `No rush — similar rhythms mix up at first. Hints are open below, press “${ch}”`,
    feedbackWrongNamed: (typed, typedCode, isListen, expected, expectedCode) =>
      `Pressed ${typed} (${typedCode}), ${isListen ? 'playing' : 'expected'} ${expected} (${expectedCode})`,
    feedbackWrongShort: (expected, expectedCode) => `Not quite: that’s ${expected} (${expectedCode})`,
    feedbackKeyGentle: (ch, code) =>
      `Almost! Follow the rhythm capsules above — send “${ch}” (${code})`,
    feedbackKeyWrongNamed: (code, matched, expected, expectedCode) =>
      `Sent ${code} (“${matched}”), expected “${expected}” (${expectedCode})`,
    feedbackKeyUnknown: (code, expected, expectedCode) =>
      `Code ${code} didn’t match. Try “${expected}” (${expectedCode})`,
    idleListen: 'Press a letter on your keyboard or click a key below',
    idleReadPre: 'Type a letter on your keyboard or click below ·',
    idleReadPost: 'hear sound hint',
    idleKeyPre: 'Hold',
    idleKeyMid: '(short = ·, long = −) or tap',
    idleKeyPost: '',
    yourRhythm: 'Your rhythm:',
    waitingSignal: 'waiting for signal…',
    erase: 'Erase',
    submitKey: 'Submit (Enter)',
    keyPressDuration: 'Key hold duration',
    keyDash: 'DASH (−)',
    keyDot: 'DOT (·)',
    keyThreshold: (ms) => `cutoff ${ms} ms`,
    autoCommitPause: 'Auto-commit pause',
    straightKeyBtn: 'Key (Space)',
    dotBtn: 'Dot (F / .)',
    dashBtn: 'Dash (J / -)',
    keypadCustomHint: 'Pick a letter (· − hints fade automatically as you remember it)',
    keypadRegularHint: 'Pick the matching letter (· − hints disappear once it sticks)',
  },

  radio: {
    title: 'Radio — Live Copy Simulator',
    subtitle:
      'Real words and phrases played continuously using strictly your unlocked letters. Type directly into the cells — no speed timer and zero impact on main course stats.',
    inventoryWords: (u, w) => `From ${u} unlocked letters: ${w} words`,
    inventoryPhrases: (p) => `${p} phrases`,
    twoLettersTip:
      'Only 2 letters are unlocked so far — real words (like EAT, TEA) appear right after your 3rd letter, and phrases like MEET ME AT NINE unlock as your alphabet grows. Try short signals now or unlock letters on the bar above.',
    messageType: 'Message type',
    formatOptions: {
      auto: { label: 'Auto', hint: 'Length grows with your unlocked letters' },
      word: { label: 'Words', hint: 'Single meaningful words' },
      phrase: { label: 'Phrases', hint: 'Short 2–3 word phrases' },
      message: { label: 'Radiograms', hint: '4–6 word radio messages' },
    },
    unavailableFormat: 'Unlocks as more letters become available',
    messagesPerSession: 'Session length',
    etherNoise: 'Radio static',
    charSpeed: 'Character speed',
    farnsworthPause: 'Letter gap (Farnsworth)',
    sessionDoneBanner: (target, exact, avgAcc) =>
      `Session of ${target} messages complete! Exact copy: ${exact} of ${target}${avgAcc !== null ? ` · average accuracy ${avgAcc}%` : ''}.`,
    newSession: 'New session',
    messageOf: (cur, target) => `Message ${cur} / ${target}`,
    messageNum: (cur) => `Message #${cur}`,
    exactCount: 'Exact:',
    avgAccuracy: 'Avg accuracy:',
    slowerBtn: 'Slower (−2 WPM)',
    slowerTitle: 'Slow down by 2 WPM, widen spacing, and replay',
    anotherBtn: 'Another',
    stopBtn: 'Stop',
    playBtn: 'Listen to message',
    wordCount: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
    cellsAriaLabel: 'Letter cells for copying the message',
    cellAriaLabel: (w, c) => `Word ${w}, letter ${c}`,
    checkBtn: 'Check',
    clearBtn: 'Clear',
    clearTitle: 'Clear all cells',
    revealBtn: 'Show answer',
    nextBtn: 'Next',
    shortcutPlay: 'play / stop',
    shortcutErase: 'erase',
    shortcutSkip: 'skip letter',
    shortcutNextWord: 'next word',
    shortcutEnter: 'check & continue',
    shortcutAnyLayout: 'any keyboard layout',
    resultClean: 'Clean copy — 100%!',
    resultRevealed: 'Message transcript (click any word to replay it):',
    resultAccuracy: (pct, m, t) => `Copy accuracy: ${pct}% (${m} of ${t} words exact)`,
    playWordTitle: (word) => `Replay “${word}”`,
    typedLabel: 'copied:',
  },

  studio: {
    title: 'Custom Text & .WAV Studio',
    subtitle:
      'Enter any Latin or Cyrillic phrase — preview in real time, download clean 16-bit PCM .wav audio for music, video or offline listening, or send it straight into the trainer.',
    presets: [
      { label: 'SOS', text: 'SOS' },
      { label: 'CQ Radio', text: 'CQ DE MORSE K' },
      { label: 'Motto', text: 'STAY CURIOUS 73' },
      { label: 'Beacon', text: 'SIGNAL CLEAR 73' },
      { label: 'Cyrillic', text: 'ТИШИНА В ЭФИРЕ 73' },
    ],
    placeholder: 'e.g. STAY CURIOUS 73 or CQ DE MORSE K...',
    unsupportedChars: 'Skipped characters without standard Morse code:',
    stopBtn: 'Stop',
    playBtn: 'Play',
    loopBtn: 'Loop',
    loopTitle: 'Repeat phrase continuously',
    charsCount: (n) => `${n} chars`,
    timbreLabel: 'Timbre:',
    timbres: {
      sine: { label: 'Pure sine', hint: 'Classic CW radio tone' },
      warm: { label: 'Warm', hint: 'Soft gentle harmonics' },
      beacon: { label: 'Beacon', hint: 'Crisp bell-like overtone' },
    },
    speedLabel: 'Speed',
    pitchLabel: 'Pitch',
    etherNoiseWav: 'Radio static in .WAV',
    emptySheet: 'Type text above to see and hear its dot-and-dash rhythm.',
    listenCharTitle: (ch) => `Play ${ch}`,
    copiedBtn: 'Copied',
    copyCodeBtn: 'Copy · −',
    downloadWavBtn: 'Download .WAV',
    trainPhraseBtn: 'Practice this text',
  },

  reference: {
    treeTitle: 'Dichotomous Morse Tree',
    treeSubtitle:
      'From the root, go left for a short dot (·) and right for a long dash (−). Click any node to hear the character and trace its path.',
    treeStart: 'START',
    treeDot: '← · dot',
    treeDash: 'dash − →',
    treeNoteRu:
      'Note: 5-element characters (Э ··−··, Ъ −−·−− and digits 0–9) continue on level 5 and are listed in the table below.',
    treeNoteEn:
      'Note: digits 0–9 use 5 elements, continue on level 5, and are listed in the table below.',
    tableTitle: 'Characters & Rhythm Cues',
    searchPlaceholder: 'Letter, code, or cue...',
    filterAll: 'All',
    filterUnlocked: 'Unlocked',
    filterDigits: 'Digits',
    locked: 'locked',
    callwordPrefix: 'NATO:',
    latinPrefix: 'Latin',
    ruPrefix: 'Cyrillic',
    historyTitle: 'Origin of International Morse & Learning by Rhythm',
    historyBody:
      'Following Pavel Schilling’s 1832 electromagnetic telegraph, Samuel Morse and Alfred Vail created the original dot-and-dash code in 1837–1844, which German engineer Friedrich Clemens Gerke refined in 1848 into the International Morse Code still used worldwide today. Modern CW training uses the Koch–Farnsworth method: hearing every letter at crisp speed from day one as a whole musical rhythm (“di-dah”) rather than visually counting dots and dashes.',
  },

  stats: {
    unlockedSymbols: 'Unlocked characters',
    roundsCompleted: 'Rounds completed:',
    avgConfidence: 'Average confidence',
    unlockThreshold: (pct) => `Unlock threshold: ${pct}%`,
    accuracy: 'Accuracy',
    totalAttempts: 'Total attempts:',
    avgReaction: 'Average reaction',
    speedGoal: 'Target for 100%: ≤ 1250 ms',
    weakSpotsTitle: 'Weak Spots & Confused Pairs',
    weakSpotsDesc:
      'The trainer automatically mixes these letters and pairs in more often, or you can launch a focused drill right now.',
    trainWeakBtn: 'Drill weak spots',
    oftenConfused: 'Often confused',
    noConfusions: 'No recurring mix-ups yet — keep practicing.',
    confusedArrow: '→ confused with',
    weakBigrams: 'Slow transitions (bigrams)',
    noBigrams: 'Not enough transition data yet — check back after a few rounds.',
    errorsLabel: 'errors',
    perSymbolTitle: 'Progress by unlocked character',
    noAttempts: 'no attempts',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    importUnsupported: 'Unsupported file format',
    importReadError: 'Failed to read file',
    resetBtn: (alpha) => `Reset progress (${alpha})`,
    confirmReset: 'Reset everything?',
    confirmResetYes: 'Yes, reset',
    cancel: 'Cancel',
  },
};

const ES_TRANSLATIONS: Translations = {
  appTitle: 'Morse — Entrenador Adaptativo de Código Morse',
  brand: 'Morse',
  unitMs: 'ms',
  unitHz: 'Hz',
  unitSec: 's',
  keySpace: 'Espacio',
  customPhraseDone:
    '¡Frase completada! Puedes repetirla o pulsar «Texto propio ×» para volver al curso adaptativo.',

  header: {
    alphabetEn: 'Latino',
    alphabetRu: 'Cirílico',
    includeDigits: '+ Dígitos 0–9',
    tabs: {
      train: 'Práctica',
      radio: 'Radio',
      studio: 'Texto propio',
      reference: 'Referencia',
      stats: 'Estadísticas',
    },
    muteSound: 'Silenciar',
    unmuteSound: 'Activar sonido',
    themeSystem: 'Sistema',
    themeDark: 'Oscuro',
    themeLight: 'Claro',
    themeTitle: (mode, isDark) =>
      mode === 'system'
        ? `Tema: sistema (${isDark ? 'oscuro' : 'claro'})`
        : mode === 'dark'
          ? 'Tema: oscuro'
          : 'Tema: claro',
    languageLabel: 'Idioma de la interfaz',
    settingsTitle: 'Ajustes del curso',
    oneDotMs: (ms) => `1 punto = ${ms} ms`,
    appearance: 'Apariencia',
    charSpeedKoch: 'Velocidad del signo (Koch)',
    farnsworthPause: 'Pausa entre signos (Farnsworth)',
    toneFreq: 'Tono',
    hintsAndChants: 'Pistas y mnemotecnia',
    hintAdaptive: 'Adaptativo',
    hintAlways: 'Siempre',
    hintHidden: 'Ocultas',
    keyThreshold: 'Corte punto / raya (manipulador)',
    keyCommitPause: 'Pausa de confirmación automática',
  },

  modeSelector: {
    inOneLevel: 'En cada ronda:',
    modes: {
      listen: { label: 'Recepción auditiva', desc: 'Señal → letra' },
      read: { label: 'Lectura visual', desc: 'Puntos-rayas → letra' },
      key: { label: 'Transmisión clave', desc: 'Letra → ritmo' },
    },
    mustKeepOne: 'Debe quedar al menos un modo activo',
    removeMode: (label) => `Quitar «${label}» de la ronda`,
    addMode: (label) => `Incluir «${label}» en la ronda`,
    bySymbol: 'Por letra',
    byWord: 'Palabras (sin reloj)',
    byWordTitle: 'Suena el grupo completo — solo cuenta la precisión, sin penalización de velocidad',
  },

  alphabetBar: {
    title: 'Escala de signos',
    unlockedOf: (u, t) => `Abiertos ${u} de ${t}`,
    mastered: 'Dominados',
    untilUnlock: 'Siguiente',
    estRounds: (n) => `~${n} ${n === 1 ? 'ronda' : 'rondas'}`,
    legendWeak: 'aprendiendo (<40%)',
    legendLearning: 'en progreso (40–79%)',
    legendMastered: 'dominado (≥80%)',
    tileLocked: 'bloqueada',
    callword: 'OACI:',
    latinTwin: 'Equivalente latino:',
    ruTwin: 'Equivalente cirílico:',
    memoryCueLabel: 'Mnemotecnia (O = −):',
    listen: 'Escuchar',
    setFocus: 'Fijar como foco',
    unlockUpTo: 'Desbloquear hasta aquí',
    close: 'Cerrar',
    confidence: 'Confianza:',
    attempts: 'Intentos:',
    correct: 'aciertos',
    avgTime: 'Tiempo medio:',
    confusedWith: 'Confundida con:',
    lockedHint:
      'Signo bloqueado — se abre automáticamente cuando las letras activas alcanzan el 80%',
  },

  rhythmStrip: {
    hintsHidden: 'Pistas ocultas · guíate por el oído',
    masteredAudioOnly: (pct) => `Dominado (${pct}%) · solo audio`,
    hintFreeZone: (pct) => `Sin pistas (${pct}%) · fijando el reflejo`,
    showOnce: 'Ver (?)',
    fadeLabel: 'Contorno rítmico:',
    fullLabel: 'Ritmo de la señal:',
    replayTitle: 'Repetir sonido (Espacio)',
    replay: 'Repetir',
  },

  trainer: {
    modeShort: { listen: 'De oído', read: 'Visual', key: 'Manipulador' },
    introMulti: (stages) =>
      'Pulsa las tarjetas (o esas letras en tu teclado) para escuchar el ritmo — esta pantalla no desaparece hasta que empieces. Cuando estés listo, pulsa «Empezar práctica»: cada ronda recorre las etapas elegidas (' +
      stages +
      ').',
    introListen:
      'Pulsa las tarjetas (o esas letras en tu teclado) para escuchar el ritmo — esta pantalla permanece hasta que empieces. Luego pulsa «Empezar práctica»: escucha la señal y pulsa la letra.',
    introRead:
      'Observa los puntos y rayas de abajo (haz clic para oírlos). Cuando estés listo, pulsa «Empezar práctica»: descifra los puntos y rayas resaltados y pulsa la letra.',
    introKey:
      'Escucha el ritmo de las tarjetas y pulsa «Empezar práctica»: transmite la letra resaltada manteniendo Espacio (corto = ·, largo = −) o pulsando F (·) y J (−).',
    unlockBannerTitle: '¡Nuevo nivel! Desbloqueado',
    listenBtn: 'Escuchar',
    hideBtn: 'Ocultar',
    roundDoneDefault: '¡Ronda completada!',
    noSpeedTimer: 'sin reloj',
    focusLabel: 'Foco:',
    streakLabel: (n) => `Racha ×${n}`,
    speedSpark: (ms) => `⚡ más rápido (${ms} ms)`,
    targetedBadge: 'Práctica dirigida: puntos débiles ×',
    customBadge: (title) => `Texto propio: «${title}» ×`,
    customFallbackTitle: 'frase',
    closeGuide: 'Cerrar guía',
    closeGuideTitle: 'Volver a la ronda actual (Esc)',
    guideBtn: 'Guía',
    guideBtnTitle: 'Abrir guía rápida y escuchar las letras de esta ronda',
    hintBtn: 'Pista (?)',
    hintBtnTitle: 'Mostrar código y ritmo (?)',
    restartCustom: 'Reiniciar',
    newRound: 'Otra ronda',
    restartCustomTitle: 'Empezar la frase desde el principio',
    newRoundTitle: 'Generar una nueva ronda corta',
    compareLabel: 'Comparar:',
    guideBadge: 'Guía rápida · letras de esta ronda',
    starterBadge: 'Inicio rápido · primeras 2 letras',
    newLetterBadge: (ch) => `Nueva letra en el curso: ${ch}`,
    guideHeading: 'Escucha los ritmos y vuelve a la ronda',
    starterHeading: 'Dos sonidos base: punto (·) y raya (−)',
    newLetterHeading: (ch) => `Conoce la letra ${ch}`,
    shortSignal: 'Pulso corto',
    longSignal: 'Pulso largo',
    rhythmLabel: 'Ritmo',
    previewBtn: 'Escuchar',
    mech1Title: '1. Una letra cada vez',
    mech1Desc: 'La siguiente letra se abre sola cuando las activas llegan al 80%.',
    mech2Title: '2. Las pistas se apagan solas',
    mech2Desc: 'Al principio ves puntos, rayas y ritmo; al memorizarla, se desvanecen.',
    mech3Title: '3. Lo difícil vuelve con suavidad',
    mech3Desc: 'Los pares confundidos y letras flojas aparecen más en las rondas siguientes.',
    backToTraining: 'Volver a la práctica',
    startTraining: 'Empezar práctica',
    introFooterPre: 'Puedes pulsar',
    introFooterPost: 'o las letras del teclado para volver a escuchar',
    audioUnlockBanner:
      'El navegador necesita un clic para activar el audio. Pulsa el botón o Espacio para escuchar.',
    enableSound: 'Activar sonido',
    actionListenWord: 'Escucha el grupo completo y escribe las letras · solo precisión',
    actionListenSingle: 'Escucha la señal y pulsa la letra correspondiente',
    actionRead: 'Lee los puntos y rayas resaltados y pulsa la letra',
    actionKeyPre: 'Transmite la letra',
    actionKeyPost: 'con la clave',
    replayGroup: 'Repetir grupo',
    replaySignal: 'Repetir señal',
    soundHint: 'Oír pista',
    listenSample: 'Oír ejemplo',
    feedbackGentle: (ch) =>
      `Con calma — al principio los ritmos parecidos se confunden. Pista abierta abajo, pulsa «${ch}»`,
    feedbackWrongNamed: (typed, typedCode, isListen, expected, expectedCode) =>
      `Pulsaste ${typed} (${typedCode}), ${isListen ? 'suena' : 'se esperaba'} ${expected} (${expectedCode})`,
    feedbackWrongShort: (expected, expectedCode) => `Casi: era ${expected} (${expectedCode})`,
    feedbackKeyGentle: (ch, code) =>
      `¡Casi! Sigue las cápsulas de arriba — envía «${ch}» (${code})`,
    feedbackKeyWrongNamed: (code, matched, expected, expectedCode) =>
      `Salió ${code} («${matched}»), pero se esperaba «${expected}» (${expectedCode})`,
    feedbackKeyUnknown: (code, expected, expectedCode) =>
      `El código ${code} no coincide. Prueba «${expected}» (${expectedCode})`,
    idleListen: 'Pulsa la letra en tu teclado o haz clic abajo',
    idleReadPre: 'Escribe la letra con el teclado o haz clic abajo ·',
    idleReadPost: 'escuchar pista',
    idleKeyPre: 'Mantén',
    idleKeyMid: '(corto = ·, largo = −) o pulsa',
    idleKeyPost: '',
    yourRhythm: 'Tu ritmo:',
    waitingSignal: 'esperando señal…',
    erase: 'Borrar',
    submitKey: 'Enviar (Enter)',
    keyPressDuration: 'Duración de pulsación',
    keyDash: 'RAYA (−)',
    keyDot: 'PUNTO (·)',
    keyThreshold: (ms) => `umbral ${ms} ms`,
    autoCommitPause: 'Pausa de confirmación',
    straightKeyBtn: 'Clave (Espacio)',
    dotBtn: 'Punto (F / .)',
    dashBtn: 'Raya (J / -)',
    keypadCustomHint: 'Elige una letra (las pistas · − desaparecen al memorizarla)',
    keypadRegularHint: 'Elige la letra correcta (las pistas · − se ocultan cuando la dominas)',
  },

  radio: {
    title: 'Radio — Simulador de recepción',
    subtitle:
      'Palabras y frases reales (inglés internacional en alfabeto latino) formadas solo con tus letras abiertas. Escribe directo en las casillas — sin reloj y sin afectar las estadísticas del curso.',
    inventoryWords: (u, w) => `Con ${u} letras abiertas: ${w} palabras`,
    inventoryPhrases: (p) => `${p} frases`,
    twoLettersTip:
      'Solo hay 2 letras abiertas — las primeras palabras (como EAT, TEA) aparecen al abrir la 3.ª letra, y frases como MEET ME AT NINE con el avance del alfabeto. Puedes probar señales cortas o abrir letras en la escala superior.',
    messageType: 'Tipo de mensaje',
    formatOptions: {
      auto: { label: 'Auto', hint: 'La longitud crece con tus letras abiertas' },
      word: { label: 'Palabras', hint: '1 palabra con sentido' },
      phrase: { label: 'Frases', hint: 'Frases cortas de 2–3 palabras' },
      message: { label: 'Radiogramas', hint: 'Mensajes de 4–6 palabras' },
    },
    unavailableFormat: 'Disponible al desbloquear más letras',
    messagesPerSession: 'Mensajes por sesión',
    etherNoise: 'Ruido de radio',
    charSpeed: 'Velocidad del signo',
    farnsworthPause: 'Pausa entre letras (Farnsworth)',
    sessionDoneBanner: (target, exact, avgAcc) =>
      `¡Sesión de ${target} mensajes terminada! Copia exacta: ${exact} de ${target}${avgAcc !== null ? ` · precisión media ${avgAcc}%` : ''}.`,
    newSession: 'Nueva sesión',
    messageOf: (cur, target) => `Mensaje ${cur} / ${target}`,
    messageNum: (cur) => `Mensaje #${cur}`,
    exactCount: 'Exactos:',
    avgAccuracy: 'Precisión media:',
    slowerBtn: 'Más lento (−2 WPM)',
    slowerTitle: 'Bajar 2 WPM, ampliar pausa y repetir',
    anotherBtn: 'Otro',
    stopBtn: 'Parar',
    playBtn: 'Escuchar mensaje',
    wordCount: (n) => `${n} ${n === 1 ? 'palabra' : 'palabras'}`,
    cellsAriaLabel: 'Casillas para escribir el mensaje',
    cellAriaLabel: (w, c) => `Palabra ${w}, letra ${c}`,
    checkBtn: 'Comprobar',
    clearBtn: 'Limpiar',
    clearTitle: 'Vaciar todas las casillas',
    revealBtn: 'Ver respuesta',
    nextBtn: 'Siguiente',
    shortcutPlay: 'escuchar / parar',
    shortcutErase: 'borrar',
    shortcutSkip: 'saltar letra',
    shortcutNextWord: 'siguiente palabra',
    shortcutEnter: 'comprobar y seguir',
    shortcutAnyLayout: 'cualquier teclado',
    resultClean: '¡Recepción limpia — 100%!',
    resultRevealed: 'Transcripción del mensaje (haz clic en cualquier palabra para oírla):',
    resultAccuracy: (pct, m, t) => `Precisión de copia: ${pct}% (${m} de ${t} palabras exactas)`,
    playWordTitle: (word) => `Escuchar «${word}»`,
    typedLabel: 'escrito:',
  },

  studio: {
    title: 'Estudio de texto propio y .WAV',
    subtitle:
      'Escribe cualquier frase en alfabeto latino o cirílico — escúchala al instante, descarga audio .wav limpio para música o vídeo, o practícala directamente en el entrenador.',
    presets: [
      { label: 'SOS', text: 'SOS' },
      { label: 'CQ Radio', text: 'CQ DE MORSE K' },
      { label: 'Frase', text: 'STAY CURIOUS 73' },
      { label: 'Faro', text: 'LUZ EN EL MAR 73' },
      { label: 'Cirílico', text: 'ТИШИНА В ЭФИРЕ 73' },
    ],
    placeholder: 'Ej.: LUZ EN EL MAR 73 o STAY CURIOUS 73...',
    unsupportedChars: 'Caracteres omitidos sin código Morse estándar:',
    stopBtn: 'Parar',
    playBtn: 'Escuchar',
    loopBtn: 'Bucle',
    loopTitle: 'Repetir la frase en bucle',
    charsCount: (n) => `${n} car.`,
    timbreLabel: 'Timbre:',
    timbres: {
      sine: { label: 'Tono puro', hint: 'Señal clásica de radio CW' },
      warm: { label: 'Cálido', hint: 'Armónicos suaves' },
      beacon: { label: 'Faro', hint: 'Matiz cristalino de campana' },
    },
    speedLabel: 'Velocidad',
    pitchLabel: 'Tono',
    etherNoiseWav: 'Ruido de radio en .WAV',
    emptySheet: 'Escribe texto arriba para ver y oír su ritmo de puntos y rayas.',
    listenCharTitle: (ch) => `Escuchar ${ch}`,
    copiedBtn: 'Copiado',
    copyCodeBtn: 'Copiar · −',
    downloadWavBtn: 'Descargar .WAV',
    trainPhraseBtn: 'Practicar este texto',
  },

  reference: {
    treeTitle: 'Árbol dicotómico de Morse',
    treeSubtitle:
      'Desde la raíz, a la izquierda va un punto corto (·) y a la derecha una raya larga (−). Haz clic en cualquier nodo para oír la letra y ver su ruta.',
    treeStart: 'INICIO',
    treeDot: '← · punto',
    treeDash: 'raya − →',
    treeNoteRu:
      'Nota: los signos de 5 elementos (Э ··−··, Ъ −−·−− y dígitos 0–9) continúan en el nivel 5 y figuran en la tabla de abajo.',
    treeNoteEn:
      'Nota: los dígitos 0–9 tienen 5 elementos, continúan en el nivel 5 y figuran en la tabla de abajo.',
    tableTitle: 'Tabla de signos y mnemotecnia',
    searchPlaceholder: 'Letra, código o palabra...',
    filterAll: 'Todos',
    filterUnlocked: 'Abiertos',
    filterDigits: 'Dígitos',
    locked: 'bloqueada',
    callwordPrefix: 'OACI:',
    latinPrefix: 'Latín',
    ruPrefix: 'Cirílico',
    historyTitle: 'Historia del Código Morse y la regla mnemotécnica de la «O»',
    historyBody:
      'Tras el telégrafo electromagnético de Pável Shilling (1832), Samuel Morse y Alfred Vail idearon el código en 1837–1844, que Friedrich Clemens Gerke refinó en 1848 hasta el Código Morse Internacional actual. En español existe una regla mnemotécnica clásica muy práctica: cada palabra empieza por la letra que representa y cada vocal «O» equivale a una raya (−), mientras que A, E, I, U equivalen a un punto (·) — por ejemplo, As-no (· −), Co-ca-co-la (− · − ·), Li-mo-na-da (· − · ·).',
  },

  stats: {
    unlockedSymbols: 'Signos abiertos',
    roundsCompleted: 'Rondas completadas:',
    avgConfidence: 'Confianza media',
    unlockThreshold: (pct) => `Umbral de apertura: ${pct}%`,
    accuracy: 'Precisión',
    totalAttempts: 'Intentos totales:',
    avgReaction: 'Reacción media',
    speedGoal: 'Meta para 100%: ≤ 1250 ms',
    weakSpotsTitle: 'Puntos débiles y confusiones',
    weakSpotsDesc:
      'El entrenador refuerza estos signos automáticamente, pero puedes lanzar una ronda dirigida cuando quieras.',
    trainWeakBtn: 'Practicar puntos débiles',
    oftenConfused: 'Confusiones frecuentes',
    noConfusions: 'Sin confusiones recurrentes por ahora — sigue practicando.',
    confusedArrow: '→ confundida con',
    weakBigrams: 'Transiciones lentas (bigramas)',
    noBigrams: 'Aún hay pocos datos de transiciones — aparecerán tras unas rondas.',
    errorsLabel: 'errores',
    perSymbolTitle: 'Progreso por signo abierto',
    noAttempts: 'sin intentos',
    exportJson: 'Exportar JSON',
    importJson: 'Importar JSON',
    importUnsupported: 'Formato de archivo no compatible',
    importReadError: 'Error al leer el archivo',
    resetBtn: (alpha) => `Reiniciar progreso (${alpha})`,
    confirmReset: '¿Seguro que quieres reiniciar?',
    confirmResetYes: 'Sí, reiniciar',
    cancel: 'Cancelar',
  },
};

const DICTIONARIES: Record<UiLanguage, Translations> = {
  en: EN_TRANSLATIONS,
  ru: RU_TRANSLATIONS,
  es: ES_TRANSLATIONS,
};

export function getTranslations(lang: UiLanguage): Translations {
  return DICTIONARIES[lang] ?? EN_TRANSLATIONS;
}
