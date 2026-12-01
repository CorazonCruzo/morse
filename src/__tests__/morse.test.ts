import { describe, expect, it } from 'vitest';
import {
  DIGIT_SYMBOLS,
  EN_DIGIT_SYMBOLS,
  EN_SYMBOLS,
  INITIAL_UNLOCKED_COUNT,
  RU_SYMBOLS,
  buildCustomLessonPlan,
  encodeCustomTextToMorse,
  getSymbolsForAlphabet,
} from '../data/alphabets';
import {
  CONFIDENCE_UNLOCK_THRESHOLD,
  LESSON_GROUP_COUNT,
  MIN_ATTEMPTS_FOR_MASTER,
  computeConfidence,
  createDefaultSettings,
  createInitialProfile,
  estimateUnlockHorizon,
  evaluateRoundAndUnlock,
  generateLesson,
  getActiveSymbols,
  getConfidenceZone,
  getGroupMode,
  normalizeEnabledModes,
  pickFocusChar,
  recordAttempt,
  unlockUpTo,
} from '../engine/adaptive';
import { computeMorseSchedule, computeTokensSchedule } from '../engine/audio';
import { classifyPressDuration, codeToSymbol, getDotDurationMs } from '../engine/keyer';
import {
  compareRadioAnswer,
  compareRadioSlots,
  convertOppositeLayout,
  getAvailableRadioPool,
  pickRadioMessage,
} from '../data/radioMessages';
import { renderMorseWavBuffer } from '../engine/wav';
import { getEffectiveHintLevel } from '../components/RhythmStrip';
import {
  detectDefaultUiLanguage,
  getLocalizedSymbolCues,
  getTranslations,
  localizeCoachBrief,
} from '../i18n';
import { resolveTypedSymbol } from '../utils/keyboard';
import { resolveIsDark } from '../utils/theme';

describe('Alphabet and chant data integrity', () => {
  it('has 32 unique Russian codes, 26 unique Latin codes, and 10 unique digit codes', () => {
    expect(RU_SYMBOLS).toHaveLength(32);
    expect(EN_SYMBOLS).toHaveLength(26);
    expect(DIGIT_SYMBOLS).toHaveLength(10);

    const ruPlusDigits = getSymbolsForAlphabet('ru', true);
    const ruCodes = new Set(ruPlusDigits.map((s) => s.code));
    expect(ruCodes.size).toBe(ruPlusDigits.length);

    const enPlusDigits = getSymbolsForAlphabet('en', true);
    const enCodes = new Set(enPlusDigits.map((s) => s.code));
    expect(enCodes.size).toBe(enPlusDigits.length);
  });

  it('matches syllables array length strictly with Morse code length for every symbol and enriches EN symbols', () => {
    expect(createDefaultSettings().alphabet).toBe('en');

    for (const sym of [...RU_SYMBOLS, ...EN_SYMBOLS, ...DIGIT_SYMBOLS, ...EN_DIGIT_SYMBOLS]) {
      expect(sym.syllables.length).toBe(sym.code.length);
      expect(sym.code).toMatch(/^[.-]+$/);
    }

    for (const sym of EN_SYMBOLS) {
      expect(sym.callword).toBeTruthy();
    }

    const lima = EN_SYMBOLS.find((s) => s.char === 'L');
    expect(lima?.syllables).toEqual(['di', 'dah', 'di', 'dit']);
    expect(lima?.chant).toBe('di-dah-di-dit');
    expect(lima?.callword).toBe('Lima');
  });
});

describe('Adaptive Keybr-style engine', () => {
  it('starts with 2 symbols, increases confidence, records confusions, and unlocks next symbol at >= 0.80', () => {
    expect(INITIAL_UNLOCKED_COUNT).toBe(2);
    let profile = createInitialProfile('en');
    const initialChars = EN_SYMBOLS.slice(0, INITIAL_UNLOCKED_COUNT).map((s) => s.char);

    for (const ch of initialChars) {
      expect(profile.symbols[ch].unlocked).toBe(true);
    }
    expect(profile.symbols[EN_SYMBOLS[INITIAL_UNLOCKED_COUNT].char].unlocked).toBe(false);

    // Record errors on 'E' -> should record confusion and stay low confidence
    profile = recordAttempt(profile, {
      expected: 'E',
      actual: 'T',
      prevChar: null,
      reactionMs: 2400,
      firstTry: false,
    });
    expect(profile.confusions['E']['T']).toBeGreaterThanOrEqual(1);
    expect(profile.symbols['E'].confidence).toBeLessThan(CONFIDENCE_UNLOCK_THRESHOLD);

    // 5 clicks alone must NOT prematurely unlock automatism
    for (let round = 0; round < 5; round++) {
      for (const ch of initialChars) {
        profile = recordAttempt(profile, {
          expected: ch,
          actual: ch,
          prevChar: ch === 'T' ? 'E' : null,
          reactionMs: 750,
          firstTry: true,
        });
      }
    }
    expect(evaluateRoundAndUnlock(profile, 'en', false).unlockedChar).toBeNull();

    // Train initial symbols accurately and briskly to real automatism (>= 16 reps & >= 0.80)
    for (let round = 0; round < MIN_ATTEMPTS_FOR_MASTER; round++) {
      for (const ch of initialChars) {
        profile = recordAttempt(profile, {
          expected: ch,
          actual: ch,
          prevChar: ch === 'T' ? 'E' : null,
          reactionMs: 650,
          firstTry: true,
        });
      }
    }

    for (const ch of initialChars) {
      expect(profile.symbols[ch].confidence).toBeGreaterThanOrEqual(CONFIDENCE_UNLOCK_THRESHOLD);
      expect(profile.symbols[ch].bestConfidence).toBeGreaterThanOrEqual(CONFIDENCE_UNLOCK_THRESHOLD);
    }

    const evaluated = evaluateRoundAndUnlock(profile, 'en', false);
    expect(evaluated.unlockedChar).toBe(EN_SYMBOLS[INITIAL_UNLOCKED_COUNT].char);
    expect(evaluated.profile.symbols[EN_SYMBOLS[INITIAL_UNLOCKED_COUNT].char].unlocked).toBe(true);
  });

  it('computes confidence zones, adaptive hint fading (hint-free before 80%), recoverKeys, and unlock horizon', () => {
    expect(getConfidenceZone(computeConfidence(1, 0.9, 900))).toBe('weak');
    expect(getConfidenceZone(0.55)).toBe('learning');
    expect(getConfidenceZone(0.85)).toBe('mastered');

    expect(getEffectiveHintLevel('adaptive', 0.25, false)).toBe('full');
    expect(getEffectiveHintLevel('adaptive', 0.55, false)).toBe('fade');
    expect(getEffectiveHintLevel('adaptive', 0.7, false)).toBe('none');
    expect(getEffectiveHintLevel('adaptive', 0.85, false)).toBe('none');
    expect(getEffectiveHintLevel('adaptive', 0.85, true)).toBe('full');
    expect(getEffectiveHintLevel('always', 0.95, false)).toBe('full');
    expect(getEffectiveHintLevel('hidden', 0.1, false)).toBe('none');

    // Test recoverKeys: previously mastered 'E' drops below 0.72, while 'T' is mastered
    let profile = createInitialProfile('en');
    for (let i = 0; i < 18; i++) {
      profile = recordAttempt(profile, { expected: 'E', actual: 'E', prevChar: null, reactionMs: 600, firstTry: true });
      profile = recordAttempt(profile, { expected: 'T', actual: 'T', prevChar: 'E', reactionMs: 600, firstTry: true });
    }
    expect(profile.symbols['E'].bestConfidence).toBeGreaterThanOrEqual(CONFIDENCE_UNLOCK_THRESHOLD);

    // Slip on 'E'
    for (let i = 0; i < 10; i++) {
      profile = recordAttempt(profile, { expected: 'E', actual: 'T', prevChar: null, reactionMs: 3200, firstTry: false });
    }
    profile.focusChar = null;
    const active = getActiveSymbols(profile, 'en', false);
    expect(profile.symbols['E'].confidence).toBeLessThan(0.72);
    expect(pickFocusChar(profile, active)).toBe('E');

    const horizon = estimateUnlockHorizon(profile, 'en', false);
    expect(horizon.nextChar).toBe('A');
    expect(horizon.readinessPct).toBeGreaterThanOrEqual(0);
    expect(horizon.readinessPct).toBeLessThanOrEqual(100);
    expect(horizon.estRoundsLeft).toBeGreaterThanOrEqual(1);
  });

  it('generates rich 6-group lessons blending focusChar with active review of previously learned letters', () => {
    let profile = createInitialProfile('en');
    profile = unlockUpTo(profile, 'en', false, 'I'); // E, T, A, N, I unlocked
    const lesson = generateLesson(profile, 'en', false, { seed: 42 });
    const unlockedSet = new Set(['E', 'T', 'A', 'N', 'I']);

    expect(lesson.groups).toHaveLength(LESSON_GROUP_COUNT);
    expect(lesson.coachBrief.headline.length).toBeGreaterThan(0);
    expect(lesson.coachBrief.tip.length).toBeGreaterThan(0);

    let totalChars = 0;
    let focusCount = 0;
    let nonFocusCount = 0;
    for (const g of lesson.groups) {
      expect(g.chars.length).toBeGreaterThanOrEqual(2);
      totalChars += g.chars.length;
      for (const ch of g.chars) {
        expect(unlockedSet.has(ch)).toBe(true);
        if (ch === lesson.focusChar) focusCount += 1;
        else nonFocusCount += 1;
      }
    }
    expect(totalChars).toBeGreaterThanOrEqual(18);
    expect(focusCount).toBeGreaterThanOrEqual(4);
    expect(nonFocusCount).toBeGreaterThanOrEqual(8);
  });

  it('combines checked training modes into contiguous stage blocks inside a 6-group level', () => {
    expect(createDefaultSettings().enabledModes).toEqual(['listen', 'read', 'key']);
    expect(normalizeEnabledModes(['key', 'listen'])).toEqual(['listen', 'key']);
    expect(normalizeEnabledModes([])).toEqual(['listen', 'read', 'key']);

    // All 3 modes checked on 6 groups -> [listen, listen, read, read, key, key]
    expect(
      [0, 1, 2, 3, 4, 5].map((gi) => getGroupMode(['listen', 'read', 'key'], gi, 0, 6)),
    ).toEqual(['listen', 'listen', 'read', 'read', 'key', 'key']);

    // 2 modes checked on 6 groups -> 3 + 3 contiguous blocks, rotating across rounds
    expect(
      [0, 1, 2, 3, 4, 5].map((gi) => getGroupMode(['listen', 'read'], gi, 0, 6)),
    ).toEqual(['listen', 'listen', 'listen', 'read', 'read', 'read']);
    expect(
      [0, 1, 2, 3, 4, 5].map((gi) => getGroupMode(['listen', 'read'], gi, 1, 6)),
    ).toEqual(['read', 'read', 'read', 'listen', 'listen', 'listen']);

    // Single mode checked -> stays in that mode for all groups
    expect([0, 1, 2, 3, 4, 5].map((gi) => getGroupMode(['key'], gi, 0, 6))).toEqual([
      'key',
      'key',
      'key',
      'key',
      'key',
      'key',
    ]);
  });

  it('evaluates whole-word listening (ignoreSpeed) purely on accuracy without speed penalty', () => {
    // 1. Word-only learner taking 5 seconds per letter still reaches unlock & 100% cleanly via accuracy
    let wordOnly = createInitialProfile('en');
    for (let i = 0; i < 14; i++) {
      wordOnly = recordAttempt(wordOnly, {
        expected: 'E',
        actual: 'E',
        prevChar: null,
        reactionMs: 5200,
        firstTry: true,
        ignoreSpeed: true,
      });
      wordOnly = recordAttempt(wordOnly, {
        expected: 'T',
        actual: 'T',
        prevChar: 'E',
        reactionMs: 4900,
        firstTry: true,
        ignoreSpeed: true,
      });
    }
    expect(wordOnly.symbols['E'].emaReactionMs).toBeLessThanOrEqual(1250);
    expect(wordOnly.symbols['E'].confidence).toBeGreaterThanOrEqual(0.95);
    expect(wordOnly.symbols['T'].confidence).toBeGreaterThanOrEqual(0.95);
    expect(evaluateRoundAndUnlock(wordOnly, 'en', false).unlockedChar).toBe('A');

    // 2. Fast letter stats are never dragged down by slow whole-word listening or errors in word mode
    let fast = createInitialProfile('en');
    for (let i = 0; i < 8; i++) {
      fast = recordAttempt(fast, {
        expected: 'E',
        actual: 'E',
        prevChar: null,
        reactionMs: 850,
        firstTry: true,
      });
    }
    const fastMsBefore = fast.symbols['E'].emaReactionMs;
    fast = recordAttempt(fast, {
      expected: 'E',
      actual: 'E',
      prevChar: 'T',
      reactionMs: 5500,
      firstTry: true,
      ignoreSpeed: true,
    });
    expect(fast.symbols['E'].emaReactionMs).toBe(fastMsBefore);

    fast = recordAttempt(fast, {
      expected: 'E',
      actual: 'T',
      prevChar: 'T',
      reactionMs: 5500,
      firstTry: false,
      ignoreSpeed: true,
    });
    expect(fast.symbols['E'].emaReactionMs).toBe(fastMsBefore);
    expect(fast.confusions['E']['T']).toBeGreaterThan(0);
    expect(fast.bigrams['TE'].emaMs).toBe(2200);
  });
});

describe('Keyboard layout-independent input, keyer, and audio timing', () => {
  it('resolves Russian letters from both Cyrillic key and physical QWERTY code, mapping Ё -> Е', () => {
    expect(resolveTypedSymbol({ key: 'а', code: 'KeyF' }, 'ru', false)).toBe('А');
    expect(resolveTypedSymbol({ key: 'f', code: 'KeyF' }, 'ru', false)).toBe('А');
    expect(resolveTypedSymbol({ key: 'ё', code: 'Backquote' }, 'ru', false)).toBe('Е');
    expect(resolveTypedSymbol({ key: ';', code: 'Semicolon' }, 'ru', false)).toBe('Ж');
    expect(resolveTypedSymbol({ key: 'f', code: 'KeyF' }, 'en', false)).toBe('F');
    expect(resolveTypedSymbol({ key: 'ф', code: 'KeyA' }, 'en', false)).toBe('A');
    expect(resolveTypedSymbol({ key: 'a', code: 'KeyA', metaKey: true }, 'en', false)).toBeNull();
    expect(resolveTypedSymbol({ key: '5', code: 'Digit5' }, 'ru', true)).toBe('5');
    expect(resolveTypedSymbol({ key: '5', code: 'Digit5' }, 'ru', false)).toBeNull();
  });

  it('classifies key press durations and decodes Morse buffers', () => {
    expect(classifyPressDuration(90, 160)).toBe('.');
    expect(classifyPressDuration(210, 160)).toBe('-');
    expect(codeToSymbol('.-..', RU_SYMBOLS)?.char).toBe('Л');
    expect(codeToSymbol('.-..', EN_SYMBOLS)?.char).toBe('L');
    expect(codeToSymbol('......', RU_SYMBOLS)).toBeNull();
  });

  it('computes accurate dot/dash audio timeline with Farnsworth pause', () => {
    expect(getDotDurationMs(15)).toBe(80);
    const schedule = computeMorseSchedule(['.-', '-'], 15, 200);
    // '.-' => 80ms dot, 80ms gap, 240ms dash = 400ms; inter-char = 240 + 200 = 440ms; '-' => 240ms => 1080ms
    expect(schedule.segments).toHaveLength(3);
    expect(schedule.segments[0]).toMatchObject({ charIndex: 0, element: '.', startMs: 0, endMs: 80 });
    expect(schedule.segments[1]).toMatchObject({ charIndex: 0, element: '-', startMs: 160, endMs: 400 });
    expect(schedule.segments[2]).toMatchObject({ charIndex: 1, element: '-', startMs: 840, endMs: 1080 });
    expect(schedule.totalDurationMs).toBe(1080);
  });

  it('defaults to system theme and resolves system/light/dark modes correctly', () => {
    expect(createDefaultSettings().themeMode).toBe('system');
    expect(resolveIsDark('system', true)).toBe(true);
    expect(resolveIsDark('system', false)).toBe(false);
    expect(resolveIsDark('dark', false)).toBe(true);
    expect(resolveIsDark('light', true)).toBe(false);
  });
});

describe('Custom text Morse studio & WAV synthesis', () => {
  it('encodes Latin, Cyrillic (mapping Ё -> Е), digits, punctuation, and word breaks cleanly', () => {
    const sos = encodeCustomTextToMorse('  SOS   73! ', 'ru');
    expect(sos.detectedAlphabet).toBe('en');
    expect(sos.hasDigits).toBe(true);
    expect(sos.asciiNotation).toBe('... --- ... / --... ...-- -.-.--');
    expect(sos.tokens.filter((t) => t.kind === 'space')).toHaveLength(1);

    const cyr = encodeCustomTextToMorse('Ёж.', 'en');
    expect(cyr.detectedAlphabet).toBe('ru');
    expect(cyr.asciiNotation).toBe('. ...- .-.-.-');
    expect(cyr.unsupportedChars).toEqual([]);

    const mixed = encodeCustomTextToMorse('HI #');
    expect(mixed.unsupportedChars).toEqual(['#']);
  });

  it('builds custom trainable LessonPlan and returns null for empty input', () => {
    expect(buildCustomLessonPlan('   ###   ', 'en')).toBeNull();

    const built = buildCustomLessonPlan('Привет 73', 'en');
    expect(built).not.toBeNull();
    expect(built?.alphabet).toBe('ru');
    expect(built?.hasDigits).toBe(true);
    expect(built?.plan.customMode).toBe(true);
    expect(built?.plan.groups).toHaveLength(2);
    expect(built?.plan.groups[0].chars).toEqual(['П', 'Р', 'И', 'В', 'Е', 'Т']);
    expect(built?.plan.groups[1].chars).toEqual(['7', '3']);
  });

  it('computes 7-dot word gap schedule and synthesizes valid 16-bit PCM WAV buffers', () => {
    const encoded = encodeCustomTextToMorse('E T', 'en');
    // At 15 WPM dot=80ms: E='.' (80ms) + wordGap(7*80=560ms) + T='-' (240ms) = 880ms
    const schedule = computeTokensSchedule(encoded.tokens, 15, 0);
    expect(schedule.segments).toHaveLength(2);
    expect(schedule.segments[0]).toMatchObject({ startMs: 0, endMs: 80 });
    expect(schedule.segments[1]).toMatchObject({ startMs: 640, endMs: 880 });
    expect(schedule.totalDurationMs).toBe(880);

    for (const timbre of ['sine', 'warm', 'beacon'] as const) {
      const buf = renderMorseWavBuffer(encoded.tokens, {
        wpm: 15,
        toneHz: 600,
        timbre,
        etherNoise: timbre === 'warm',
        sampleRate: 22050,
      });

      const view = new DataView(buf);
      const riff = String.fromCharCode(
        view.getUint8(0),
        view.getUint8(1),
        view.getUint8(2),
        view.getUint8(3),
      );
      const wave = String.fromCharCode(
        view.getUint8(8),
        view.getUint8(9),
        view.getUint8(10),
        view.getUint8(11),
      );
      expect(riff).toBe('RIFF');
      expect(wave).toBe('WAVE');
      const dataSize = view.getUint32(40, true);
      expect(buf.byteLength).toBe(44 + dataSize);
      expect(dataSize).toBeGreaterThan(20000);

      let maxSample = 0;
      for (let off = 44; off < buf.byteLength; off += 2) {
        const s = Math.abs(view.getInt16(off, true));
        if (s > maxSample) maxSample = s;
      }
      expect(maxSample).toBeGreaterThan(5000);
    }
  });
});

describe('Radio Copy Simulator (Эфир) pool filtering and accuracy grading', () => {
  it('strictly filters meaningful words and phrases to unlocked letters at 3, 6, and 26 letters', () => {
    const pool3 = getAvailableRadioPool(['E', 'T', 'A'], 'en');
    const set3 = new Set(['E', 'T', 'A', ' ']);
    expect(pool3.words.some((w) => w.text === 'EAT')).toBe(true);
    expect(pool3.words.some((w) => w.text === 'TEA')).toBe(true);
    expect(pool3.phrases.some((p) => p.text === 'EAT TEA')).toBe(true);
    for (const item of pool3.all) {
      for (const ch of item.text) {
        expect(set3.has(ch)).toBe(true);
      }
    }

    const pool6 = getAvailableRadioPool(['E', 'T', 'A', 'N', 'I', 'M'], 'en');
    const set6 = new Set(['E', 'T', 'A', 'N', 'I', 'M', ' ']);
    expect(pool6.words.length).toBeGreaterThanOrEqual(50);
    expect(pool6.phrases.length + pool6.messages.length).toBeGreaterThanOrEqual(25);
    expect(pool6.all.some((item) => item.text === 'MEET ME AT NINE')).toBe(true);
    for (const item of pool6.all) {
      for (const ch of item.text) {
        expect(set6.has(ch)).toBe(true);
      }
    }

    const poolAllEn = getAvailableRadioPool(EN_SYMBOLS.map((s) => s.char), 'en');
    expect(poolAllEn.words.length).toBeGreaterThanOrEqual(2500);
    expect(poolAllEn.phrases.length + poolAllEn.messages.length).toBeGreaterThanOrEqual(400);

    const poolRu6 = getAvailableRadioPool(['Е', 'Т', 'А', 'Н', 'И', 'М'], 'ru');
    const setRu6 = new Set(['Е', 'Т', 'А', 'Н', 'И', 'М', ' ']);
    expect(poolRu6.words.length).toBeGreaterThanOrEqual(40);
    expect(poolRu6.phrases.length + poolRu6.messages.length).toBeGreaterThanOrEqual(12);
    for (const item of poolRu6.all) {
      for (const ch of item.text) {
        expect(setRu6.has(ch)).toBe(true);
      }
    }

    const poolAllRu = getAvailableRadioPool(RU_SYMBOLS.map((s) => s.char), 'ru');
    expect(poolAllRu.words.length).toBeGreaterThanOrEqual(2500);
    expect(poolAllRu.phrases.length + poolAllRu.messages.length).toBeGreaterThanOrEqual(300);

    const picked = pickRadioMessage(pool6, 'message', [], 6);
    expect(picked.text.length).toBeGreaterThan(0);
  });

  it('converts accidental opposite-script keyboard layout and grades purely on accuracy', () => {
    expect(convertOppositeLayout('уфе еуф', 'en')).toEqual({
      converted: 'EAT TEA',
      didConvert: true,
    });
    expect(convertOppositeLayout('eat tea', 'en')).toEqual({
      converted: 'EAT TEA',
      didConvert: false,
    });

    const exact = compareRadioAnswer('EAT TEA', '  уфе   еуф ', 'en');
    expect(exact.isExact).toBe(true);
    expect(exact.wasLayoutConverted).toBe(true);
    expect(exact.accuracyPct).toBe(100);
    expect(exact.wordsMatched).toBe(2);

    const partial = compareRadioAnswer('MEET AT NINE', 'MEET IT NINE', 'en');
    expect(partial.isExact).toBe(false);
    expect(partial.wordsMatched).toBe(2);
    expect(partial.totalWords).toBe(3);
    expect(partial.accuracyPct).toBe(90);

    const ruYo = compareRadioAnswer('ТЕМА НЕ ТА', 'тёма не та', 'ru');
    expect(ruYo.isExact).toBe(true);
    expect(ruYo.accuracyPct).toBe(100);
  });

  it('grades direct skeleton slots accurately without shifting across skipped letters or words', () => {
    const exact = compareRadioSlots('EAT TEA', ['E', 'A', 'T', 'T', 'E', 'A'], 'en');
    expect(exact.isExact).toBe(true);
    expect(exact.accuracyPct).toBe(100);
    expect(exact.wordsMatched).toBe(2);

    // Skipped internal letter ('?' and empty '') keeps subsequent letters aligned
    const skippedLetter = compareRadioSlots('MEET ME', ['M', '?', 'E', 'T', 'M', 'E'], 'en');
    expect(skippedLetter.isExact).toBe(false);
    expect(skippedLetter.wordsMatched).toBe(1);
    expect(skippedLetter.accuracyPct).toBe(83);
    expect(skippedLetter.words[0].actual).toBe('M?ET');
    expect(skippedLetter.words[0].chars.map((c) => c.ok)).toEqual([true, false, true, true]);
    expect(skippedLetter.words[1].matched).toBe(true);

    // Skipped entire first word still grades the second word in its own slot position
    const skippedWord = compareRadioSlots('MEET ME', ['', '', '', '', 'M', 'E'], 'en');
    expect(skippedWord.wordsMatched).toBe(1);
    expect(skippedWord.accuracyPct).toBe(33);
    expect(skippedWord.words[0].actual).toBe('');
    expect(skippedWord.words[1].matched).toBe(true);
  });
});

describe('Internationalization (EN / RU / ES) and localized mnemonics', () => {
  it('auto-detects UI language from browser preferences with English fallback', () => {
    expect(detectDefaultUiLanguage(['ru-RU', 'en-US'])).toBe('ru');
    expect(detectDefaultUiLanguage(['es-MX', 'en-US'])).toBe('es');
    expect(detectDefaultUiLanguage(['en-GB'])).toBe('en');
    expect(detectDefaultUiLanguage(['fr-FR', 'de-DE'])).toBe('en');
    expect(detectDefaultUiLanguage(['de-DE', 'es-ES'])).toBe('es');
  });

  it('provides culturally adapted EN/ES mnemonics without leaking Russian into non-Russian locales', () => {
    for (const sym of EN_SYMBOLS) {
      expect(sym.mnemonicEn && sym.mnemonicEn.length > 0).toBe(true);
      expect(sym.mnemonicEs && sym.mnemonicEs.length > 0).toBe(true);

      // Verify Spanish "O = dash, other vowels = dot" rule mathematically on every letter A-Z
      const vowels = [...(sym.mnemonicEs ?? '').toLowerCase()].filter((ch) =>
        'aeiouáéíóú'.includes(ch),
      );
      const derivedCode = vowels.map((v) => (v === 'o' || v === 'ó' ? '-' : '.')).join('');
      expect(derivedCode).toBe(sym.code);

      // Non-Russian locales must never show Cyrillic text on Latin symbols
      const enCue = getLocalizedSymbolCues(sym, 'en', 'en');
      const esCue = getLocalizedSymbolCues(sym, 'es', 'en');
      expect(/[А-Яа-яЁё]/.test(`${enCue.chant} ${enCue.memoryCue ?? ''} ${enCue.subBadge ?? ''}`)).toBe(false);
      expect(/[А-Яа-яЁё]/.test(`${esCue.chant} ${esCue.memoryCue ?? ''} ${esCue.subBadge ?? ''}`)).toBe(false);
    }

    // Even when viewing Cyrillic alphabet in EN/ES UI, syllables switch cleanly to universal di/dit/dah
    const ruD = RU_SYMBOLS.find((s) => s.char === 'Д')!;
    expect(getLocalizedSymbolCues(ruD, 'ru', 'ru').chant).toBe('доо-ми-ки');
    expect(getLocalizedSymbolCues(ruD, 'en', 'ru').chant).toBe('dah-di-dit');
    expect(getLocalizedSymbolCues(ruD, 'es', 'ru').chant).toBe('dah-di-dit');

    // Coach briefs translate cleanly across locales
    const symMap = Object.fromEntries(EN_SYMBOLS.map((s) => [s.char, s]));
    const brief = {
      kind: 'new-symbol' as const,
      headline: 'Осваиваем знак D',
      tip: 'Подсказка',
      focusChar: 'D',
    };
    const enBrief = localizeCoachBrief(brief, symMap, 'en', 'en');
    const esBrief = localizeCoachBrief(brief, symMap, 'es', 'en');
    expect(/[А-Яа-яЁё]/.test(`${enBrief.headline} ${enBrief.tip}`)).toBe(false);
    expect(/[А-Яа-яЁё]/.test(`${esBrief.headline} ${esBrief.tip}`)).toBe(false);
    expect(getTranslations('en').brand).toBe('Morse');
    expect(getTranslations('es').brand).toBe('Morse');
    expect(getTranslations('ru').brand).toBe('Морзе');
  });
});
