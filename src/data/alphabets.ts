import type { AlphabetId, LessonGroup, LessonPlan, SymbolDef } from '../types/morse';

export const RU_SYMBOLS: SymbolDef[] = [
  {
    char: 'Е',
    display: 'Е',
    code: '.',
    syllables: ['ест'],
    chant: 'ест',
    latinTwin: 'E',
    note: 'Также передаёт Ё',
    noteKey: 'ruYo',
    category: 'letter',
    neighbors: ['И', 'Т', 'А'],
  },
  {
    char: 'Т',
    display: 'Т',
    code: '-',
    syllables: ['таак'],
    chant: 'таак',
    latinTwin: 'T',
    category: 'letter',
    neighbors: ['М', 'Е', 'Н'],
  },
  {
    char: 'А',
    display: 'А',
    code: '.-',
    syllables: ['ай', 'даа'],
    chant: 'ай-даа',
    latinTwin: 'A',
    category: 'letter',
    neighbors: ['Н', 'В', 'Р', 'У'],
  },
  {
    char: 'Н',
    display: 'Н',
    code: '-.',
    syllables: ['ноо', 'мер'],
    chant: 'ноо-мер',
    latinTwin: 'N',
    category: 'letter',
    neighbors: ['А', 'Д', 'К', 'Г'],
  },
  {
    char: 'И',
    display: 'И',
    code: '..',
    syllables: ['и', 'ди'],
    chant: 'и-ди',
    latinTwin: 'I',
    category: 'letter',
    neighbors: ['Е', 'С', 'У', 'М'],
  },
  {
    char: 'М',
    display: 'М',
    code: '--',
    syllables: ['маа', 'маа'],
    chant: 'маа-маа',
    latinTwin: 'M',
    category: 'letter',
    neighbors: ['Т', 'О', 'Г', 'И'],
  },
  {
    char: 'С',
    display: 'С',
    code: '...',
    syllables: ['си', 'не', 'е'],
    chant: 'си-не-е',
    latinTwin: 'S',
    category: 'letter',
    neighbors: ['И', 'Х', 'О', 'Ж'],
  },
  {
    char: 'О',
    display: 'О',
    code: '---',
    syllables: ['оо', 'коо', 'лоо'],
    chant: 'оо-коо-лоо',
    latinTwin: 'O',
    category: 'letter',
    neighbors: ['М', 'Ш', 'С', 'Ч'],
  },
  {
    char: 'Р',
    display: 'Р',
    code: '.-.',
    syllables: ['ре', 'шаа', 'ет'],
    chant: 'ре-шаа-ет',
    latinTwin: 'R',
    category: 'letter',
    neighbors: ['К', 'Л', 'А', 'П'],
  },
  {
    char: 'К',
    display: 'К',
    code: '-.-',
    syllables: ['каак', 'де', 'лаа'],
    chant: 'каак-де-лаа',
    latinTwin: 'K',
    category: 'letter',
    neighbors: ['Р', 'Н', 'Ц', 'Ы'],
  },
  {
    char: 'Д',
    display: 'Д',
    code: '-..',
    syllables: ['доо', 'ми', 'ки'],
    chant: 'доо-ми-ки',
    latinTwin: 'D',
    category: 'letter',
    neighbors: ['У', 'Н', 'Б', 'Ь'],
  },
  {
    char: 'У',
    display: 'У',
    code: '..-',
    syllables: ['у', 'нес', 'лоо'],
    chant: 'у-нес-лоо',
    latinTwin: 'U',
    category: 'letter',
    neighbors: ['Д', 'Г', 'В', 'Ж'],
  },
  {
    char: 'В',
    display: 'В',
    code: '.--',
    syllables: ['ви', 'даа', 'лаа'],
    chant: 'ви-даа-лаа',
    latinTwin: 'W',
    category: 'letter',
    neighbors: ['Г', 'А', 'П', 'Й'],
  },
  {
    char: 'Г',
    display: 'Г',
    code: '--.',
    syllables: ['гаа', 'раа', 'жик'],
    chant: 'гаа-раа-жик',
    latinTwin: 'G',
    category: 'letter',
    neighbors: ['В', 'М', 'З', 'Щ'],
  },
  {
    char: 'Л',
    display: 'Л',
    code: '.-..',
    syllables: ['лу', 'наа', 'ти', 'ки'],
    chant: 'лу-наа-ти-ки',
    latinTwin: 'L',
    category: 'letter',
    neighbors: ['Р', 'Ф', 'Я', 'Б'],
  },
  {
    char: 'П',
    display: 'П',
    code: '.--.',
    syllables: ['пи', 'лаа', 'поо', 'ёт'],
    chant: 'пи-лаа-поо-ёт',
    latinTwin: 'P',
    category: 'letter',
    neighbors: ['В', 'Ь', 'Я', 'Й'],
  },
  {
    char: 'Б',
    display: 'Б',
    code: '-...',
    syllables: ['баа', 'ки', 'те', 'кут'],
    chant: 'баа-ки-те-кут',
    latinTwin: 'B',
    category: 'letter',
    neighbors: ['Д', 'Ж', 'Х', 'З'],
  },
  {
    char: 'З',
    display: 'З',
    code: '--..',
    syllables: ['заа', 'каа', 'ти', 'ки'],
    chant: 'заа-каа-ти-ки',
    latinTwin: 'Z',
    category: 'letter',
    neighbors: ['Г', 'Ю', 'Б', 'Ч'],
  },
  {
    char: 'Я',
    display: 'Я',
    code: '.-.-',
    syllables: ['я', 'маал', 'я', 'маал'],
    chant: 'я-маал-я-маал',
    category: 'letter',
    neighbors: ['Ц', 'Р', 'П', 'Л'],
  },
  {
    char: 'Ы',
    display: 'Ы',
    code: '-.--',
    syllables: ['ыы', 'не', 'наа', 'доо'],
    chant: 'ыы-не-наа-доо',
    latinTwin: 'Y',
    category: 'letter',
    neighbors: ['К', 'Щ', 'Ц', 'Ь'],
  },
  {
    char: 'Ь',
    display: 'Ь',
    code: '-..-',
    syllables: ['тоо', 'мяг', 'кий', 'знаак'],
    chant: 'тоо-мяг-кий-знаак',
    latinTwin: 'X',
    note: 'В радиообмене также заменяет Ъ',
    category: 'letter',
    neighbors: ['П', 'Д', 'Б', 'Ы'],
  },
  {
    char: 'Ж',
    display: 'Ж',
    code: '...-',
    syllables: ['жи', 'ви', 'те', 'таак'],
    chant: 'жи-ви-те-таак',
    latinTwin: 'V',
    category: 'letter',
    neighbors: ['Б', 'Х', 'У', 'С'],
  },
  {
    char: 'Х',
    display: 'Х',
    code: '....',
    syllables: ['хи', 'ми', 'чи', 'те'],
    chant: 'хи-ми-чи-те',
    latinTwin: 'H',
    category: 'letter',
    neighbors: ['С', 'Ш', 'Ж', 'Б'],
  },
  {
    char: 'Ч',
    display: 'Ч',
    code: '---.',
    syllables: ['чаа', 'шаа', 'тоо', 'нет'],
    chant: 'чаа-шаа-тоо-нет',
    category: 'letter',
    neighbors: ['О', 'Ш', 'Щ', 'З'],
  },
  {
    char: 'Ш',
    display: 'Ш',
    code: '----',
    syllables: ['шаа', 'роо', 'ваа', 'рыы'],
    chant: 'шаа-роо-ваа-рыы',
    category: 'letter',
    neighbors: ['О', 'Ч', 'Х', 'Й'],
  },
  {
    char: 'Й',
    display: 'Й',
    code: '.---',
    syllables: ['йес', 'наа', 'паа', 'раа'],
    chant: 'йес-наа-паа-раа',
    latinTwin: 'J',
    category: 'letter',
    neighbors: ['В', 'Ч', 'П', 'Ю'],
  },
  {
    char: 'Ю',
    display: 'Ю',
    code: '..--',
    syllables: ['ю', 'ли', 'аа', 'наа'],
    chant: 'ю-ли-аа-наа',
    category: 'letter',
    neighbors: ['З', 'У', 'Ф', 'Й'],
  },
  {
    char: 'Ф',
    display: 'Ф',
    code: '..-.',
    syllables: ['фи', 'ли', 'моон', 'чик'],
    chant: 'фи-ли-моон-чик',
    latinTwin: 'F',
    category: 'letter',
    neighbors: ['Л', 'У', 'Ю', 'Ц'],
  },
  {
    char: 'Ц',
    display: 'Ц',
    code: '-.-.',
    syllables: ['цаа', 'пли', 'наа', 'ши'],
    chant: 'цаа-пли-наа-ши',
    latinTwin: 'C',
    category: 'letter',
    neighbors: ['Я', 'К', 'Ы', 'Ф'],
  },
  {
    char: 'Щ',
    display: 'Щ',
    code: '--.-',
    syllables: ['щаа', 'ваам', 'не', 'шаа'],
    chant: 'щаа-ваам-не-шаа',
    latinTwin: 'Q',
    category: 'letter',
    neighbors: ['Ы', 'Г', 'Ч', 'Ъ'],
  },
  {
    char: 'Э',
    display: 'Э',
    code: '..-..',
    syllables: ['э', 'ле', 'роон', 'чи', 'ки'],
    chant: 'э-ле-роон-чи-ки',
    category: 'letter',
    neighbors: ['Ф', 'У', 'Л', 'Ъ'],
  },
  {
    char: 'Ъ',
    display: 'Ъ',
    code: '--.--',
    syllables: ['твёёр', 'дыый', 'не', 'мяяг', 'киий'],
    chant: 'твёёр-дыый-не-мяяг-киий',
    note: 'Редкий знак; допустимо заменять на Ь',
    noteKey: 'ruHardSign',
    category: 'letter',
    neighbors: ['Щ', 'Ь', 'Э', 'Ш'],
  },
];

export function makeCwSyllables(code: string): string[] {
  const arr = [...code];
  return arr.map((ch, idx) => {
    if (ch === '-') return 'dah';
    return idx === arr.length - 1 ? 'dit' : 'di';
  });
}

function makeEnSymbol(
  char: string,
  code: string,
  callword: string,
  ruTwin: string,
  mnemonicEn: string,
  mnemonicEs: string,
  neighbors: string[],
): SymbolDef {
  const syllables = makeCwSyllables(code);
  return {
    char,
    display: char,
    code,
    syllables,
    chant: syllables.join('-'),
    callword,
    mnemonicEn,
    mnemonicEs,
    ruTwin,
    category: 'letter',
    neighbors,
  };
}

export const EN_SYMBOLS: SymbolDef[] = [
  makeEnSymbol('E', '.', 'Echo', 'Е «ест»', 'eh', 'El', ['I', 'T', 'A']),
  makeEnSymbol('T', '-', 'Tango', 'Т «таак»', 'TALL', 'Tos', ['M', 'E', 'N']),
  makeEnSymbol('A', '.-', 'Alfa', 'А «ай-даа»', 'a-PART', 'As-no', ['N', 'W', 'R', 'U']),
  makeEnSymbol('N', '-.', 'November', 'Н «ноо-мер»', 'NA-vy', 'No-ta', ['A', 'D', 'K', 'G']),
  makeEnSymbol('I', '..', 'India', 'И «и-ди»', 'dig-it', 'Is-la', ['E', 'S', 'U', 'M']),
  makeEnSymbol('M', '--', 'Mike', 'М «маа-маа»', 'MA-MA', 'Mo-to', ['T', 'O', 'G', 'I']),
  makeEnSymbol('S', '...', 'Sierra', 'С «си-не-е»', 'sil-ver-ware', 'Sar-di-na', ['I', 'H', 'O', 'V']),
  makeEnSymbol('O', '---', 'Oscar', 'О «оо-коо-лоо»', 'HO-HO-HO', 'O-to-ño', ['M', 'S', 'G', 'W']),
  makeEnSymbol('R', '.-.', 'Romeo', 'Р «ре-шаа-ет»', 'ro-TA-tion', 'Ra-mo-na', ['K', 'L', 'A', 'P']),
  makeEnSymbol('K', '-.-', 'Kilo', 'К «каак-де-лаа»', 'KANG-a-ROO', 'Kó-li-co', ['R', 'N', 'C', 'Y']),
  makeEnSymbol('D', '-..', 'Delta', 'Д «доо-ми-ки»', 'DOG-did-it', 'Do-ce-na', ['U', 'N', 'B', 'X']),
  makeEnSymbol('U', '..-', 'Uniform', 'У «у-нес-лоо»', 'un-der-STAND', 'Ú-ni-co', ['D', 'G', 'W', 'V']),
  makeEnSymbol('W', '.--', 'Whiskey', 'В «ви-даа-лаа»', 'the-WORLD-WAR', 'Wi-go-tón', ['G', 'A', 'P', 'J']),
  makeEnSymbol('G', '--.', 'Golf', 'Г «гаа-раа-жик»', 'GOOD-GRAV-y', 'Gón-do-la', ['W', 'M', 'Z', 'Q']),
  makeEnSymbol('L', '.-..', 'Lima', 'Л «лу-наа-ти-ки»', 'lin-O-le-um', 'Li-mo-na-da', ['R', 'F', 'B', 'P']),
  makeEnSymbol('P', '.--.', 'Papa', 'П «пи-лаа-поо-ёт»', 'a-PAN-CAKE-mix', 'Pi-so-to-nes', ['W', 'X', 'J', 'L']),
  makeEnSymbol('B', '-...', 'Bravo', 'Б «баа-ки-те-кут»', 'BOB-is-the-man', 'Bo-na-par-te', ['D', 'V', 'H', 'Z']),
  makeEnSymbol('H', '....', 'Hotel', 'Х «хи-ми-чи-те»', 'hip-pi-ty-hop', 'Hi-ma-la-ya', ['S', 'V', 'B', 'F']),
  makeEnSymbol('V', '...-', 'Victor', 'Ж «жи-ви-те-таак»', 'vic-to-ry-VEE', 'Ven-ti-la-dor', ['B', 'H', 'U', 'S']),
  makeEnSymbol('F', '..-.', 'Foxtrot', 'Ф «фи-ли-моон-чик»', 'did-she-FIND-it', 'Fa-ra-o-na', ['L', 'U', 'H', 'C']),
  makeEnSymbol('Y', '-.--', 'Yankee', 'Ы «ыы-не-наа-доо»', 'YEL-low-YO-YO', 'Yo-te-so-plo', ['K', 'Q', 'C', 'X']),
  makeEnSymbol('X', '-..-', 'X-ray', 'Ь «тоо-мяг-кий-знаак»', 'X-marks-the-SPOT', 'Xo-chi-mil-co', ['P', 'D', 'B', 'Y']),
  makeEnSymbol('C', '-.-.', 'Charlie', 'Ц «цаа-пли-наа-ши»', 'CO-ca-CO-la', 'Co-ca-co-la', ['K', 'Y', 'F', 'Q']),
  makeEnSymbol('Z', '--..', 'Zulu', 'З «заа-каа-ти-ки»', 'ZINC-ZOO-keep-er', 'Zo-zo-bra-da', ['G', 'B', 'Q', 'D']),
  makeEnSymbol('J', '.---', 'Juliett', 'Й «йес-наа-паа-раа»', 'a-JET-PLANE-ROARS', 'Ja-bo-no-so', ['W', 'P', 'Y', 'Q']),
  makeEnSymbol('Q', '--.-', 'Quebec', 'Щ «щаа-ваам-не-шаа»', 'GOD-SAVE-the-QUEEN', 'Qo-co-ri-co', ['Y', 'G', 'Z', 'C']),
];

export const DIGIT_SYMBOLS: SymbolDef[] = [
  { char: '1', display: '1', code: '.----', syllables: ['и', 'тооль', 'коо', 'оод', 'наа'], chant: 'и-тооль-коо-оод-наа', category: 'digit', neighbors: ['9', '2', '0'] },
  { char: '2', display: '2', code: '..---', syllables: ['две', 'не', 'хоо', 'роо', 'шоо'], chant: 'две-не-хоо-роо-шоо', category: 'digit', neighbors: ['8', '1', '3'] },
  { char: '3', display: '3', code: '...--', syllables: ['три', 'те', 'бе', 'маа', 'лоо'], chant: 'три-те-бе-маа-лоо', category: 'digit', neighbors: ['7', '2', '4'] },
  { char: '4', display: '4', code: '....-', syllables: ['чет', 'ве', 'ри', 'те', 'каа'], chant: 'чет-ве-ри-те-каа', category: 'digit', neighbors: ['6', '3', '5'] },
  { char: '5', display: '5', code: '.....', syllables: ['пя', 'ти', 'ле', 'ти', 'е'], chant: 'пя-ти-ле-ти-е', category: 'digit', neighbors: ['4', '6', '0'] },
  { char: '6', display: '6', code: '-....', syllables: ['поо', 'шес', 'ти', 'бе', 'ри'], chant: 'поо-шес-ти-бе-ри', category: 'digit', neighbors: ['4', '5', '7'] },
  { char: '7', display: '7', code: '--...', syllables: ['даа', 'даа', 'се', 'ме', 'ри'], chant: 'даа-даа-се-ме-ри', category: 'digit', neighbors: ['3', '6', '8'] },
  { char: '8', display: '8', code: '---..', syllables: ['воось', 'моо', 'гоо', 'и', 'ди'], chant: 'воось-моо-гоо-и-ди', category: 'digit', neighbors: ['2', '7', '9'] },
  { char: '9', display: '9', code: '----.', syllables: ['наа', 'ноо', 'наа', 'ноо', 'ми'], chant: 'наа-ноо-наа-ноо-ми', category: 'digit', neighbors: ['1', '8', '0'] },
  { char: '0', display: '0', code: '-----', syllables: ['нооль', 'тоо', 'оо', 'коо', 'лоо'], chant: 'нооль-тоо-оо-коо-лоо', category: 'digit', neighbors: ['9', '1', '5'] },
];

export const EN_DIGIT_SYMBOLS: SymbolDef[] = DIGIT_SYMBOLS.map((d) => {
  const syllables = makeCwSyllables(d.code);
  return {
    ...d,
    syllables,
    chant: syllables.join('-'),
    ruTwin: d.chant,
  };
});

export const RU_VOWELS = new Set(['А', 'Е', 'И', 'О', 'У', 'Ы', 'Э', 'Ю', 'Я']);
export const EN_VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Y']);

export const INITIAL_UNLOCKED_COUNT = 2;

export function getSymbolsForAlphabet(alphabet: AlphabetId, includeDigits: boolean): SymbolDef[] {
  const letters = alphabet === 'ru' ? RU_SYMBOLS : EN_SYMBOLS;
  const digits = alphabet === 'ru' ? DIGIT_SYMBOLS : EN_DIGIT_SYMBOLS;
  return includeDigits ? [...letters, ...digits] : letters;
}

export function getSymbolMap(alphabet: AlphabetId, includeDigits = true): Record<string, SymbolDef> {
  const list = getSymbolsForAlphabet(alphabet, includeDigits);
  const map: Record<string, SymbolDef> = {};
  for (const item of list) {
    map[item.char] = item;
  }
  return map;
}

export function formatCodePretty(code: string): string {
  return [...code].map((c) => (c === '.' ? '·' : '−')).join(' ');
}

export const PUNCTUATION_CODES: Record<string, string> = {
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  '!': '-.-.--',
  '-': '-....-',
  '—': '-....-',
  '–': '-....-',
  '/': '-..-.',
  ':': '---...',
  ';': '-.-.-.',
  '(': '-.--.',
  ')': '-.--.-',
  '"': '.-..-.',
  '«': '.-..-.',
  '»': '.-..-.',
  "'": '.----.',
  '@': '.--.-.',
  '=': '-...-',
  '+': '.-.-.',
};

export type EncodedMorseToken =
  | {
      kind: 'char';
      index: number;
      raw: string;
      normalized: string;
      code: string;
      alphabet?: AlphabetId;
    }
  | {
      kind: 'space';
      index: number;
    };

export interface EncodedCustomText {
  tokens: EncodedMorseToken[];
  prettyNotation: string;
  asciiNotation: string;
  unsupportedChars: string[];
  detectedAlphabet: AlphabetId;
  hasDigits: boolean;
}

const EN_LOOKUP: Record<string, SymbolDef> = Object.fromEntries(
  EN_SYMBOLS.map((s) => [s.char, s]),
);
const RU_LOOKUP: Record<string, SymbolDef> = Object.fromEntries(
  RU_SYMBOLS.map((s) => [s.char, s]),
);
const DIGIT_LOOKUP: Record<string, SymbolDef> = Object.fromEntries(
  DIGIT_SYMBOLS.map((s) => [s.char, s]),
);

/** Encodes arbitrary Latin/Cyrillic/digit/punctuation text into structured Morse tokens. */
export function encodeCustomTextToMorse(
  text: string,
  fallbackAlphabet: AlphabetId = 'en',
): EncodedCustomText {
  const tokens: EncodedMorseToken[] = [];
  const unsupportedSet = new Set<string>();
  let enCount = 0;
  let ruCount = 0;
  let hasDigits = false;
  let pendingSpace = false;

  for (const rawChar of text) {
    if (/\s/.test(rawChar)) {
      if (tokens.length > 0) {
        pendingSpace = true;
      }
      continue;
    }

    const upper = rawChar.toUpperCase();
    const normalized = upper === 'Ё' ? 'Е' : upper;

    let code: string | undefined;
    let charAlpha: AlphabetId | undefined;

    if (EN_LOOKUP[normalized]) {
      code = EN_LOOKUP[normalized].code;
      charAlpha = 'en';
      enCount += 1;
    } else if (RU_LOOKUP[normalized]) {
      code = RU_LOOKUP[normalized].code;
      charAlpha = 'ru';
      ruCount += 1;
    } else if (DIGIT_LOOKUP[normalized]) {
      code = DIGIT_LOOKUP[normalized].code;
      hasDigits = true;
    } else if (PUNCTUATION_CODES[normalized]) {
      code = PUNCTUATION_CODES[normalized];
    }

    if (!code) {
      unsupportedSet.add(rawChar);
      continue;
    }

    if (pendingSpace) {
      tokens.push({ kind: 'space', index: tokens.length });
      pendingSpace = false;
    }

    tokens.push({
      kind: 'char',
      index: tokens.length,
      raw: rawChar,
      normalized,
      code,
      alphabet: charAlpha,
    });
  }

  const wordsPretty: string[] = [];
  const wordsAscii: string[] = [];
  let curPretty: string[] = [];
  let curAscii: string[] = [];

  for (const tok of tokens) {
    if (tok.kind === 'space') {
      if (curPretty.length > 0) {
        wordsPretty.push(curPretty.join('  '));
        wordsAscii.push(curAscii.join(' '));
        curPretty = [];
        curAscii = [];
      }
    } else {
      curPretty.push(formatCodePretty(tok.code));
      curAscii.push(tok.code);
    }
  }
  if (curPretty.length > 0) {
    wordsPretty.push(curPretty.join('  '));
    wordsAscii.push(curAscii.join(' '));
  }

  const detectedAlphabet: AlphabetId =
    ruCount > enCount ? 'ru' : enCount > ruCount ? 'en' : fallbackAlphabet;

  return {
    tokens,
    prettyNotation: wordsPretty.join(' / '),
    asciiNotation: wordsAscii.join(' / '),
    unsupportedChars: Array.from(unsupportedSet),
    detectedAlphabet,
    hasDigits,
  };
}

/** Builds a trainable LessonPlan from user-supplied text. */
export function buildCustomLessonPlan(
  text: string,
  fallbackAlphabet: AlphabetId = 'en',
): { plan: LessonPlan; alphabet: AlphabetId; hasDigits: boolean } | null {
  const encoded = encodeCustomTextToMorse(text, fallbackAlphabet);
  const alphabet = encoded.detectedAlphabet;
  const symbolMap = getSymbolMap(alphabet, true);

  const groups: LessonGroup[] = [];
  const rawWords = text.trim().split(/\s+/).filter(Boolean);

  for (const rawWord of rawWords) {
    const cleanChars: string[] = [];
    for (const ch of rawWord) {
      const upper = ch.toUpperCase();
      const norm = upper === 'Ё' ? 'Е' : upper;
      if (symbolMap[norm]) {
        cleanChars.push(norm);
      }
    }
    if (cleanChars.length === 0) continue;

    if (cleanChars.length <= 8) {
      groups.push({
        text: cleanChars.join(''),
        chars: cleanChars,
        isRealWord: true,
      });
    } else {
      for (let i = 0; i < cleanChars.length; i += 6) {
        const chunk = cleanChars.slice(i, i + 6);
        groups.push({
          text: chunk.join(''),
          chars: chunk,
          isRealWord: true,
        });
      }
    }

    if (groups.length >= 12) break;
  }

  const slicedGroups = groups.slice(0, 12);
  if (slicedGroups.length === 0) return null;

  const hasDigits = slicedGroups.some((g) => g.chars.some((c) => c >= '0' && c <= '9'));
  const trimmed = text.trim().replace(/\s+/g, ' ');
  const customTitle = trimmed.length > 36 ? `${trimmed.slice(0, 35)}…` : trimmed;

  return {
    alphabet,
    hasDigits,
    plan: {
      groups: slicedGroups,
      focusChar: slicedGroups[0].chars[0],
      weakTargets: [],
      targetedMode: false,
      customMode: true,
      customTitle,
      coachBrief: {
        kind: 'custom-text',
        headline: 'Тренировка по вашему тексту',
        tip: 'Проходите свою фразу на слух, глазами или ключом. Нажмите «Свой текст ×», чтобы вернуться к адаптивному потоку.',
      },
    },
  };
}
