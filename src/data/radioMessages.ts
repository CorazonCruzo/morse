import type { AlphabetId } from '../types/morse';
import { EN_WORDS, RU_WORDS } from './words';

export type RadioMessageFormat = 'auto' | 'word' | 'phrase' | 'message';

export interface RadioMessageItem {
  text: string;
  wordCount: number;
  category: 'word' | 'phrase' | 'message';
}

export interface RadioPoolSummary {
  words: RadioMessageItem[];
  phrases: RadioMessageItem[];
  messages: RadioMessageItem[];
  all: RadioMessageItem[];
}

export interface RadioCharDiff {
  expected: string;
  actual: string | null;
  ok: boolean;
}

export interface RadioWordDiff {
  expected: string;
  actual: string;
  matched: boolean;
  chars: RadioCharDiff[];
}

export interface RadioAnswerComparison {
  normalizedActual: string;
  wasLayoutConverted: boolean;
  isExact: boolean;
  accuracyPct: number;
  wordsMatched: number;
  totalWords: number;
  words: RadioWordDiff[];
}

/**
 * Curated meaningful multi-word English phrases & radiograms, ordered from
 * ultra-early subsets (E, T, A -> +N -> +I -> +M -> +S -> +O -> +R/K/D/U/W/G/L/P -> full A-Z).
 * Runtime pool filtering guarantees 100% of characters are in the user's unlocked set.
 */
export const EN_RADIO_MESSAGES: string[] = [
  // {E, T, A} (3 letters)
  'EAT TEA',
  'ATE TEA',
  'AT TEA',
  // {E, T, A, N} (4 letters)
  'TEN ANTS',
  'NEAT TENT',
  'NEAT NET',
  'EAT AT TEN',
  'ATE AT TEN',
  'A TAN ANT',
  'A NEAT TENT',
  'A TENANT ATE',
  'EAT TEA AT TEN',
  'A NEAT TAN TENT',
  // {E, T, A, N, I} (5 letters)
  'AT NINE',
  'IN A TENT',
  'IN A TIN',
  'NEAT TIE',
  'TIE IT',
  'EAT AT NINE',
  'EAT IN A TENT',
  'ATE IT AT NINE',
  'TEN AT AN INN',
  'A TIN IN A NET',
  'NINE AT AN INN',
  'EAT TEA AT NINE',
  'A NEAT TIE AT NINE',
  // {E, T, A, N, I, M} (6 letters)
  'NAME IT',
  'AIM AT IT',
  'A NEAT ITEM',
  'EAT MINT TEA',
  'MEET AT NINE',
  'MEET AT TEN',
  'MEET ME AT NINE',
  'MEET ME AT TEN',
  'I MET A MAN',
  'I AM IN TIME',
  'MAIN TEAM MET',
  'MEET A TEAM MATE',
  'TEAM MET AT NINE',
  'EAT MEAT AT TEN',
  'MEET AT MAIN INN',
  'MINT TEA IN A TIN',
  'I ATE MINT TEA',
  'TAME AN ANT',
  'MAIN TENT AT NINE',
  'NAME A TEAM MATE',
  'MAN MET TEAM AT TEN',
  'A MAIN ITEM IN TIME',
  // {E, T, A, N, I, M, S} (7 letters)
  'IT IS TIME',
  'MIST AT SEA',
  'IT SEEMS NEAT',
  'TASTE MINT TEA',
  'STEAM IN A TIN',
  'SENT TEN ITEMS',
  'SEEN TEN ANTS',
  'TEN MEN AT SEA',
  'EAST TEAM IS IN',
  'TEST IS IN TIME',
  'SIT AT MAIN SEAT',
  'SAME TIME SAME SEAT',
  'MEET ME AT EAST SEA',
  'MIST IS AT EAST SEA',
  'A SAINT IN A TENT',
  'TEN TEAMS MET AT NINE',
  // {E, T, A, N, I, M, S, O} (8 letters)
  'SOS',
  'SOS AT SEA',
  'SEE ME SOON',
  'MEET AT NOON',
  'MOON ON SEA',
  'NOISE IN MIST',
  'NOT SO SOON',
  'SENT ONE NOTE',
  'SOON IT IS NOON',
  'TOAST ON A STONE',
  'ONE STONE AT A TIME',
  'NOTE ON MAIN TENT',
  'ON TIME AT STATION',
  'SOMEONE IS ON SITE',
  'SOS NOON AT EAST SEA',
  'NOISE ON MAIN STATION',
  'TEN MEN MET AT NOON',
  'ONE NOTE SENT AT NOON',
  // + R, K, D, U, W, G, L, P (9..16 letters)
  'SEND RADIO SIGNAL',
  'SIGNAL IS GOOD',
  'WARM TEA IN TENT',
  'WAIT AT MAIN GATE',
  'WIND AND RAIN',
  'GOLD RING IN SAND',
  'LIGHT LAMP AT PORT',
  'PLAN IS GOOD',
  'STORM NEAR EAST PORT',
  'DARK WATER NEAR LAND',
  'WIND AND RAIN AT DAWN',
  'GOOD MORNING TEAM',
  'TRAIN AT MAIN STATION',
  'LISTEN TO RADIO SIGNAL',
  'SIGNAL LOST NEAR PORT',
  'SEND RADIO SIGNAL AT NOON',
  'GO NORTH PAST DARK WOOD',
  'MEET UNDER OLD PINE',
  'DROP LINE IN WATER',
  'KEEP WIND AT STERN',
  'WARM LAMP GLOWS AT DAWN',
  'ALL MEN ON MAIN LAND',
  // Full alphabet (17..26 letters)
  'CQ DE MORSE K',
  'STAY CURIOUS',
  'LOUD AND CLEAR',
  'BASE CAMP ALL SAFE',
  'MESSAGE RECEIVED CLEAR',
  'WEATHER CLEAR VISIBILITY HIGH',
  'SHIP NEEDS HELP NEAR COAST',
  'BATTERY LOW SWITCH TO BEACON',
  'STAY CALM RESCUE ON THE WAY',
  'FOLLOW THE LIGHT ABOVE CLIFF',
  'COFFEE IS HOT COME TO CAMP',
  'BRIGHT STARS OVER SILENT VALLEY',
  'EVERY SIGNAL COUNTS KEEP GOING',
];

/**
 * Curated meaningful Russian phrases & radiograms, ordered from
 * early subsets (Е, Т, А -> +Н -> +И -> +М -> +С -> +О -> +Р/К/Д/У/В/Г/Л/П -> full А-Я).
 */
export const RU_RADIO_MESSAGES: string[] = [
  // {Е, Т, А, Н} (4 letters)
  'ТЕТ А ТЕТ',
  'НЕТ ТЕНТА',
  'ТА АНТЕННА',
  'НА ТЕНТЕ',
  // {Е, Т, А, Н, И} (5 letters)
  'ТЕНИ ТАИТ',
  'ТИНА НА ТЕНТЕ',
  'НИНА НЕ ТА',
  'ТЕНИ НА ТЕНТЕ',
  'НИТИ НА ТЕНТЕ',
  // {Е, Т, А, Н, И, М} (6 letters)
  'АННА ТАМ',
  'ТИМ ТАМ',
  'МАМА ТАМ',
  'ТИНА ТАМ',
  'НЕТ МИН',
  'ТЕМА НЕ ТА',
  'НИНА И ТИМ ТАМ',
  'МАМА И АННА ТАМ',
  'ТИМ МАНИТ ТИТАНА',
  'МИНА НА ТЕНТЕ',
  // {Е, Т, А, Н, И, М, С} (7 letters)
  'ТИМ ЕСТ',
  'МЕСТА НЕТ',
  'СТЕНА ТАМ',
  'СМЕНА ТАМ',
  'НАС ТАМ НЕТ',
  'АННА ЕСТ САМА',
  'СМЕНА НА МЕСТЕ',
  'ТИМ НА МЕСТЕ',
  'МАМА И НИНА ТАМ',
  'СМЕТА НА МЕСТЕ',
  'ТЕСТ НА МЕСТЕ',
  'НАС СЕМЕНА МАНИТ',
  // {Е, Т, А, Н, И, М, С, О} (8 letters)
  'ОН ТАМ',
  'МОСТ ТАМ',
  'ОН НЕ ЕСТ',
  'СОНЕТ О СНЕ',
  'СОСНА И ОСИНА',
  'ТОННА СЕНА',
  'АТОМ И НЕОН',
  'МОНЕТА НА МЕСТЕ',
  'СТОИТ НА МОСТЕ',
  'ТЕСТО НА МЕСТЕ',
  'СОС НА МОСТЕ',
  'АНТОН И СЕМЕН ТАМ',
  'СЕМЕН СТОИТ НА МОСТЕ',
  'АНТОН НОСИТ МОНЕТЫ',
  'НОТА И СОН НА МОСТЕ',
  'МОМЕНТ НАСТАЕТ СОННО',
  // + Р, К, Д, У, В, Г, Л, П (9..16 letters)
  'УТРО НА МОРЕ',
  'ДОМ У РЕКИ',
  'ВЕТЕР И ГРОМ',
  'КАТЕР У ПОРТА',
  'ТУМАН НАД ЛЕСОМ',
  'КОМАНДА НА МЕСТЕ',
  'РАДИО НА ВОЛНЕ',
  'РАДАР ВИДИТ ПОРТ',
  'ГРОМ НАД ГОРОДОМ',
  'МАРТ И ВЕСНА',
  'ЛАМПА ГОРИТ У ДОМА',
  'СИГНАЛ ИДЕТ РОВНО',
  'МОТОР ИДЕТ РОВНО',
  'ВОДА И ЛЕС ТАМ',
  'КУРС НА СЕВЕР',
  'КАТЕР ИДЕТ В ПОРТ УТРОМ',
  // Full alphabet
  'СИГНАЛ ПРИНЯТ ЧИСТО',
  'МАЯК ВИДЕН НА ГОРИЗОНТЕ',
  'ТИШИНА В ЭФИРЕ ПРИЕМ',
  'ПОГОДА ЯСНАЯ ВЕТЕР СЛАБЫЙ',
  'ВЫХОДИМ НА СВЯЗЬ В ПОЛНОЧЬ',
  'КОМАНДА В ПОРЯДКЕ ЖДЕМ ОТВЕТА',
  'СВЕТ В ОКНЕ НЕ ГАСНЕТ ДО УТРА',
  'ЧАЙ ГОРЯЧИЙ ВОЗВРАЩАЙСЯ В ЛАГЕРЬ',
  'КООРДИНАТЫ ПОЛУЧЕНЫ ИДЕМ К БЕРЕГУ',
];

function normalizeRuText(text: string): string {
  return text.toUpperCase().replace(/Ё/g, 'Е').replace(/\s+/g, ' ').trim();
}

function normalizeEnText(text: string): string {
  return text.toUpperCase().replace(/\s+/g, ' ').trim();
}

function isSupportedBySet(text: string, unlockedSet: Set<string>): boolean {
  let hasLetter = false;
  for (const ch of text) {
    if (ch === ' ') continue;
    if (!unlockedSet.has(ch)) return false;
    hasLetter = true;
  }
  return hasLetter;
}

function classifyItem(text: string): RadioMessageItem {
  const wordCount = text.split(' ').filter(Boolean).length;
  const category =
    wordCount <= 1 ? 'word' : wordCount <= 3 ? 'phrase' : 'message';
  return { text, wordCount, category };
}

/**
 * Generates additional 100% grammatical, semantically coherent phrases & radiograms
 * strictly from currently unlocked letters so the radio simulator never feels repetitive.
 */
function buildTemplatedRadioMessages(
  unlockedSet: Set<string>,
  alphabet: AlphabetId,
): string[] {
  const ok = (part: string) => isSupportedBySet(part, unlockedSet);
  const out: string[] = [];

  if (alphabet === 'en') {
    const actions = [
      'EAT', 'MEET', 'MEET ME', 'WAIT', 'REST', 'START', 'STOP',
      'CALL', 'LAND', 'WORK', 'STAY', 'COME', 'LEAVE', 'REPORT', 'SIGNAL',
    ].filter(ok);
    const times = [
      'TEN', 'NINE', 'NOON', 'DAWN', 'DUSK', 'NIGHT', 'SUNSET', 'SUNRISE',
    ].filter(ok);
    if (ok('AT')) {
      for (const a of actions) {
        for (const t of times) {
          out.push(`${a} AT ${t}`);
        }
      }
    }

    const foodVerbs = ['EAT', 'TASTE'].filter(ok);
    const foods = ['TEA', 'MINT TEA', 'MEAT', 'WARM TEA', 'TOAST'].filter(ok);
    for (const v of foodVerbs) {
      for (const f of foods) {
        out.push(`${v} ${f}`);
      }
    }

    const radioVerbs = [
      'SEND', 'SENT', 'KEEP', 'HOLD', 'FIND', 'READ', 'HEAR', 'CHECK', 'FOLLOW',
    ].filter(ok);
    const radioObjs = [
      'ONE NOTE', 'TEN ITEMS', 'MAIN ITEM', 'THE NOTE', 'THE SIGNAL',
      'RADIO SIGNAL', 'THE MAP', 'THE LIGHT', 'THE PATH', 'THE CODE',
      'THE BEACON', 'THE MESSAGE',
    ].filter(ok);
    for (const v of radioVerbs) {
      for (const o of radioObjs) {
        out.push(`${v} ${o}`);
      }
    }

    const adjs = [
      'NEAT', 'MAIN', 'EAST', 'WEST', 'NORTH', 'SOUTH', 'DARK', 'WARM',
      'COLD', 'CALM', 'HIGH', 'CLEAR', 'QUIET', 'BRIGHT', 'SAFE', 'SILENT',
    ].filter(ok);
    const nouns = [
      'TENT', 'TEAM', 'NOTE', 'MIST', 'NOISE', 'LAMP', 'WIND', 'RAIN',
      'STORM', 'SIGNAL', 'TRAIN', 'BOAT', 'SHIP', 'LIGHT', 'BEACON', 'CAMP',
    ].filter(ok);
    const places = [
      'AT SEA', 'IN TENT', 'AT INN', 'AT SITE', 'AT STATION', 'AT PORT',
      'ON LAND', 'AT GATE', 'IN TOWN', 'ON HILL', 'IN CAMP', 'ON COAST',
      'AT TOWER', 'AT BRIDGE',
    ].filter(ok);
    for (const adj of adjs) {
      for (const n of nouns) {
        if (adj === n) continue;
        for (const p of places) {
          if (p.includes(n)) continue;
          out.push(`${adj} ${n} ${p}`);
          if (out.length >= 420) break;
        }
        if (out.length >= 420) break;
      }
      if (out.length >= 420) break;
    }

    const statuses = [
      'TEAM IS IN', 'MIST AT SEA', 'NOISE IN MIST', 'SIGNAL IS CLEAR',
      'SIGNAL IS GOOD', 'STORM IS NEAR', 'WIND IS HIGH', 'SEA IS CALM',
      'CAMP IS SAFE', 'WATER IS LOW', 'PATH IS CLEAR', 'NIGHT IS CALM',
      'RADIO IS READY', 'WEATHER IS CLEAR',
    ].filter(ok);
    const directives = [
      'MEET AT NINE', 'MEET AT TEN', 'MEET AT NOON', 'WAIT AT PORT',
      'WAIT AT GATE', 'SEND ONE NOTE', 'KEEP ON COURSE', 'STAY AT BASE',
      'REPORT AT DAWN', 'HOLD THE LINE', 'COME TO CAMP', 'SEND SIGNAL',
    ].filter(ok);
    for (const st of statuses) {
      for (const d of directives) {
        out.push(`${st} ${d}`);
        if (out.length >= 560) break;
      }
      if (out.length >= 560) break;
    }

    return out;
  }

  // Russian case-agreed templates
  const subjects = [
    'АННА', 'ТИМ', 'НИНА', 'МАМА', 'СМЕНА', 'КОМАНДА', 'КАТЕР', 'ДОМ',
    'МОСТ', 'МАЯК', 'ЛАМПА', 'ГРУППА', 'ЛАГЕРЬ', 'ПОЕЗД', 'КОРАБЛЬ', 'ОТРЯД',
  ].filter(ok);
  const locations = [
    'ТАМ', 'НА МЕСТЕ', 'НА МОСТЕ', 'У ПОРТА', 'У РЕКИ', 'У ДОМА',
    'У ЛЕСА', 'НА МОРЕ', 'НА БЕРЕГУ', 'В ПОРТУ', 'В ЛАГЕРЕ',
    'НА СТАНЦИИ', 'НА ГОРИЗОНТЕ', 'НА СЕВЕРЕ', 'НА ЮГЕ',
  ].filter(ok);
  for (const s of subjects) {
    for (const loc of locations) {
      if (
        (s === 'МОСТ' && loc.includes('МОСТ')) ||
        (s === 'ДОМ' && loc.includes('ДОМ')) ||
        (s === 'ЛАГЕРЬ' && loc.includes('ЛАГЕР'))
      ) {
        continue;
      }
      out.push(`${s} ${loc}`);
      if (out.length >= 220) break;
    }
    if (out.length >= 220) break;
  }

  const phenomena = [
    'ТЕНИ', 'ТУМАН', 'ВЕТЕР', 'ГРОМ', 'ДОЖДЬ', 'ШТОРМ', 'ТИШИНА',
    'СВЕТ', 'СИГНАЛ', 'РАДИО', 'ЗАРЯ', 'СНЕГ',
  ].filter(ok);
  const contexts = [
    'НА ТЕНТЕ', 'НА МОСТЕ', 'НА МОРЕ', 'НАД ЛЕСОМ', 'НАД ГОРОДОМ',
    'У ПОРТА', 'У РЕКИ', 'УТРОМ', 'НОЧЬЮ', 'НА РАССВЕТЕ', 'В ЭФИРЕ',
    'НА БЕРЕГУ', 'В ГОРАХ',
  ].filter(ok);
  for (const ph of phenomena) {
    for (const ctx of contexts) {
      out.push(`${ph} ${ctx}`);
      if (out.length >= 380) break;
    }
    if (out.length >= 380) break;
  }

  const ruStatuses = [
    'СМЕНА НА МЕСТЕ', 'КОМАНДА НА МЕСТЕ', 'СИГНАЛ ИДЕТ РОВНО',
    'МОТОР ИДЕТ РОВНО', 'СИГНАЛ ПРИНЯТ ЧИСТО', 'ПОГОДА ЯСНАЯ',
    'МОРЕ СПОКОЙНО', 'ВЕТЕР СЛАБЫЙ', 'ПУТЬ СВОБОДЕН', 'МАЯК ВИДЕН',
  ].filter(ok);
  const ruCommands = [
    'ЖДЕМ ОТВЕТА', 'КУРС НА СЕВЕР', 'КУРС НА ПОРТ', 'ИДЕМ К БЕРЕГУ',
    'ПЕРЕХОЖУ НА ПРИЕМ', 'ОСТАЕМСЯ НА СВЯЗИ', 'ВЫХОДИМ УТРОМ', 'ДО СВЯЗИ',
  ].filter(ok);
  for (const st of ruStatuses) {
    for (const cmd of ruCommands) {
      out.push(`${st} ${cmd}`);
      if (out.length >= 520) break;
    }
    if (out.length >= 520) break;
  }

  return out;
}

/**
 * Returns all meaningful single words, short phrases, and radiograms that use
 * strictly the user's currently unlocked characters.
 */
export function getAvailableRadioPool(
  unlockedChars: Iterable<string>,
  alphabet: AlphabetId,
): RadioPoolSummary {
  const unlockedSet = new Set<string>();
  for (const ch of unlockedChars) {
    const norm = ch.toUpperCase() === 'Ё' ? 'Е' : ch.toUpperCase();
    unlockedSet.add(norm);
  }

  const rawWords = alphabet === 'ru' ? RU_WORDS : EN_WORDS;
  const rawMessages = alphabet === 'ru' ? RU_RADIO_MESSAGES : EN_RADIO_MESSAGES;

  const seenWords = new Set<string>();
  const words: RadioMessageItem[] = [];
  for (const w of rawWords) {
    const norm = alphabet === 'ru' ? normalizeRuText(w) : normalizeEnText(w);
    if (norm.length < 2 || seenWords.has(norm)) continue;
    if (isSupportedBySet(norm, unlockedSet)) {
      seenWords.add(norm);
      words.push({ text: norm, wordCount: 1, category: 'word' });
    }
  }

  // Ensure even a brand-new 2-letter profile (E, T) has gentle playable mini-signals
  if (words.length === 0) {
    const fallback = alphabet === 'ru' ? ['ТЕ', 'ТЕТ', 'ЕТ'] : ['TEE', 'ET', 'TET'];
    for (const w of fallback) {
      if (isSupportedBySet(w, unlockedSet)) {
        words.push({ text: w, wordCount: 1, category: 'word' });
      }
    }
  }

  const seenMsgs = new Set<string>();
  const phrases: RadioMessageItem[] = [];
  const messages: RadioMessageItem[] = [];

  const combinedMessages = [
    ...rawMessages,
    ...buildTemplatedRadioMessages(unlockedSet, alphabet),
  ];

  for (const raw of combinedMessages) {
    const norm = alphabet === 'ru' ? normalizeRuText(raw) : normalizeEnText(raw);
    if (!norm || seenMsgs.has(norm)) continue;
    if (!isSupportedBySet(norm, unlockedSet)) continue;
    seenMsgs.add(norm);
    const item = classifyItem(norm);
    if (item.category === 'word') {
      if (!seenWords.has(norm)) {
        seenWords.add(norm);
        words.push(item);
      }
    } else if (item.category === 'phrase') {
      phrases.push(item);
    } else {
      messages.push(item);
    }
  }

  return {
    words,
    phrases,
    messages,
    all: [...words, ...phrases, ...messages],
  };
}

/**
 * Picks a meaningful next message from the unlocked pool, favoring fresher items
 * and scaling naturally in length as more letters are unlocked.
 */
export function pickRadioMessage(
  pool: RadioPoolSummary,
  format: RadioMessageFormat,
  recentTexts: string[] = [],
  unlockedCount = 3,
): RadioMessageItem {
  let candidates: RadioMessageItem[] = [];

  if (format === 'word') {
    candidates = pool.words;
  } else if (format === 'phrase') {
    candidates = pool.phrases.length > 0 ? pool.phrases : pool.words;
  } else if (format === 'message') {
    candidates =
      pool.messages.length > 0
        ? pool.messages
        : pool.phrases.length > 0
          ? pool.phrases
          : pool.words;
  } else {
    // 'auto': naturally grows from single words -> phrases -> radiograms as alphabet expands
    if (unlockedCount <= 3) {
      candidates = [...pool.words, ...pool.phrases];
    } else if (unlockedCount <= 6) {
      candidates =
        pool.phrases.length > 0
          ? [...pool.phrases, ...pool.phrases, ...pool.words.slice(0, 12), ...pool.messages]
          : [...pool.words, ...pool.messages];
    } else {
      candidates = [
        ...pool.messages,
        ...pool.messages,
        ...pool.phrases,
        ...pool.words.slice(-14),
      ];
    }
  }

  if (candidates.length === 0) {
    candidates = pool.all;
  }

  const recentSet = new Set(recentTexts.slice(-8));
  const fresh = candidates.filter((item) => !recentSet.has(item.text));
  const finalPool = fresh.length > 0 ? fresh : candidates;

  if (finalPool.length === 0) {
    return { text: 'ET', wordCount: 1, category: 'word' };
  }

  // Prefer slightly richer items (more characters / words) as unlockedCount grows
  const weighted = finalPool.map((item) => {
    const lengthBonus =
      unlockedCount >= 6 && item.wordCount >= 2 ? 1.4 : 1;
    return { item, weight: lengthBonus };
  });
  const total = weighted.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * total;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) return w.item;
  }
  return weighted[weighted.length - 1].item;
}

const RU_TO_EN_CHAR: Record<string, string> = {
  Й: 'Q', Ц: 'W', У: 'E', К: 'R', Е: 'T', Н: 'Y', Г: 'U', Ш: 'I', Щ: 'O', З: 'P',
  Ф: 'A', Ы: 'S', В: 'D', А: 'F', П: 'G', Р: 'H', О: 'J', Л: 'K', Д: 'L',
  Я: 'Z', Ч: 'X', С: 'C', М: 'V', И: 'B', Т: 'N', Ь: 'M',
};

const EN_TO_RU_CHAR: Record<string, string> = {
  Q: 'Й', W: 'Ц', E: 'У', R: 'К', T: 'Е', Y: 'Н', U: 'Г', I: 'Ш', O: 'Щ', P: 'З',
  '[': 'Х', ']': 'Ъ',
  A: 'Ф', S: 'Ы', D: 'В', F: 'А', G: 'П', H: 'Р', J: 'О', K: 'Л', L: 'Д',
  ';': 'Ж', "'": 'Э',
  Z: 'Я', X: 'Ч', C: 'С', V: 'М', B: 'И', N: 'Т', M: 'Ь',
  ',': 'Б', '.': 'Ю', '`': 'Е',
};

/**
 * Detects when a user typed in the opposite macOS/OS keyboard layout (e.g. "уфе" for "EAT")
 * and converts it cleanly to the target alphabet.
 */
export function convertOppositeLayout(
  rawText: string,
  targetAlphabet: AlphabetId,
): { converted: string; didConvert: boolean } {
  const upper = rawText.toUpperCase();
  const hasCyr = /[А-ЯЁ]/.test(upper);
  const hasLat = /[A-Z]/.test(upper);

  if (targetAlphabet === 'en' && hasCyr && !hasLat) {
    const mapped = [...upper]
      .map((ch) => {
        const norm = ch === 'Ё' ? 'Е' : ch;
        return RU_TO_EN_CHAR[norm] ?? norm;
      })
      .join('');
    return { converted: mapped, didConvert: true };
  }

  if (targetAlphabet === 'ru' && hasLat && !hasCyr) {
    const mapped = [...upper]
      .map((ch) => EN_TO_RU_CHAR[ch] ?? ch)
      .join('');
    return { converted: mapped, didConvert: true };
  }

  return { converted: upper, didConvert: false };
}

/**
 * Grades a decoded radio message purely on accuracy (zero speed penalty).
 */
export function compareRadioAnswer(
  expectedRaw: string,
  actualRaw: string,
  alphabet: AlphabetId,
): RadioAnswerComparison {
  const expected =
    alphabet === 'ru' ? normalizeRuText(expectedRaw) : normalizeEnText(expectedRaw);
  const { converted, didConvert } = convertOppositeLayout(actualRaw, alphabet);
  const normalizedActual =
    alphabet === 'ru' ? normalizeRuText(converted) : normalizeEnText(converted);

  const expWords = expected.split(' ').filter(Boolean);
  const actWords = normalizedActual.split(' ').filter(Boolean);

  let totalChars = 0;
  let matchedChars = 0;
  let wordsMatched = 0;

  const words: RadioWordDiff[] = expWords.map((ew, wi) => {
    const aw = actWords[wi] ?? '';
    const chars: RadioCharDiff[] = [];
    const maxLen = Math.max(ew.length, aw.length);

    for (let ci = 0; ci < maxLen; ci++) {
      const ec = ew[ci] ?? '';
      const ac = aw[ci] ?? null;
      if (ec) {
        totalChars += 1;
        const ok = ec === ac;
        if (ok) matchedChars += 1;
        chars.push({ expected: ec, actual: ac, ok });
      }
    }

    const matched = ew === aw;
    if (matched) wordsMatched += 1;
    return { expected: ew, actual: aw, matched, chars };
  });

  // Penalize slightly if extra unexpected words were appended
  if (actWords.length > expWords.length) {
    for (let wi = expWords.length; wi < actWords.length; wi++) {
      totalChars += actWords[wi].length;
    }
  }

  const isExact = expected === normalizedActual;
  const accuracyPct =
    totalChars > 0 ? Math.round((matchedChars / totalChars) * 100) : 0;

  return {
    normalizedActual,
    wasLayoutConverted: didConvert,
    isExact,
    accuracyPct,
    wordsMatched,
    totalWords: expWords.length,
    words,
  };
}

/**
 * Grades per-cell skeleton slots directly without shifting characters across skipped
 * letters ('?' or empty cells) or skipped words.
 */
export function compareRadioSlots(
  expectedRaw: string,
  slots: string[],
  alphabet: AlphabetId,
): RadioAnswerComparison {
  const expected =
    alphabet === 'ru' ? normalizeRuText(expectedRaw) : normalizeEnText(expectedRaw);
  const expWords = expected.split(' ').filter(Boolean);

  let flatIdx = 0;
  let totalChars = 0;
  let matchedChars = 0;
  let wordsMatched = 0;
  const wordDisplayParts: string[] = [];

  const words: RadioWordDiff[] = expWords.map((ew) => {
    const rawWordSlots: string[] = [];
    for (let ci = 0; ci < ew.length; ci++) {
      const raw = (slots[flatIdx] ?? '').trim().toUpperCase();
      flatIdx += 1;
      const norm = alphabet === 'ru' && raw === 'Ё' ? 'Е' : raw;
      rawWordSlots.push(norm);
    }

    let lastFilledIdx = -1;
    for (let ci = 0; ci < rawWordSlots.length; ci++) {
      if (rawWordSlots[ci] !== '') lastFilledIdx = ci;
    }

    const chars: RadioCharDiff[] = [];
    let actualWord = '';
    for (let ci = 0; ci < ew.length; ci++) {
      const ec = ew[ci];
      const cell = rawWordSlots[ci];
      const ok = cell !== '' && cell !== '?' && cell === ec;
      totalChars += 1;
      if (ok) matchedChars += 1;
      chars.push({ expected: ec, actual: cell || null, ok });
      if (ci <= lastFilledIdx) {
        actualWord += cell === '' ? '?' : cell;
      }
    }

    const matched = chars.every((c) => c.ok);
    if (matched) wordsMatched += 1;
    if (actualWord) wordDisplayParts.push(actualWord);

    return {
      expected: ew,
      actual: actualWord,
      matched,
      chars,
    };
  });

  const isExact = words.length > 0 && words.every((w) => w.matched);
  const accuracyPct =
    totalChars > 0 ? Math.round((matchedChars / totalChars) * 100) : 0;

  return {
    normalizedActual: wordDisplayParts.join(' '),
    wasLayoutConverted: false,
    isExact,
    accuracyPct,
    wordsMatched,
    totalWords: expWords.length,
    words,
  };
}
