import type { AlphabetId } from '../types/morse';

const RU_CODE_MAP: Record<string, string> = {
  KeyQ: 'Й',
  KeyW: 'Ц',
  KeyE: 'У',
  KeyR: 'К',
  KeyT: 'Е',
  KeyY: 'Н',
  KeyU: 'Г',
  KeyI: 'Ш',
  KeyO: 'Щ',
  KeyP: 'З',
  BracketLeft: 'Х',
  BracketRight: 'Ъ',
  KeyA: 'Ф',
  KeyS: 'Ы',
  KeyD: 'В',
  KeyF: 'А',
  KeyG: 'П',
  KeyH: 'Р',
  KeyJ: 'О',
  KeyK: 'Л',
  KeyL: 'Д',
  Semicolon: 'Ж',
  Quote: 'Э',
  KeyZ: 'Я',
  KeyX: 'Ч',
  KeyC: 'С',
  KeyV: 'М',
  KeyB: 'И',
  KeyN: 'Т',
  KeyM: 'Ь',
  Comma: 'Б',
  Period: 'Ю',
  Backquote: 'Е',
};

const DIGIT_CODE_MAP: Record<string, string> = {
  Digit0: '0',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  Numpad0: '0',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4',
  Numpad5: '5',
  Numpad6: '6',
  Numpad7: '7',
  Numpad8: '8',
  Numpad9: '9',
};

const RU_LETTERS_SET = new Set([
  'А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З', 'И', 'Й', 'К', 'Л', 'М', 'Н', 'О', 'П',
  'Р', 'С', 'Т', 'У', 'Ф', 'Х', 'Ц', 'Ч', 'Ш', 'Щ', 'Ъ', 'Ы', 'Ь', 'Э', 'Ю', 'Я',
]);

export interface KeyEventLike {
  key: string;
  code: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
}

export function resolveTypedSymbol(
  event: KeyEventLike,
  alphabet: AlphabetId,
  includeDigits: boolean,
): string | null {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return null;
  }

  const rawKey = event.key.toUpperCase();

  if (includeDigits) {
    if (/^[0-9]$/.test(rawKey)) return rawKey;
    if (event.code in DIGIT_CODE_MAP) return DIGIT_CODE_MAP[event.code];
  }

  if (alphabet === 'ru') {
    const normalizedRu = rawKey === 'Ё' ? 'Е' : rawKey;
    if (RU_LETTERS_SET.has(normalizedRu)) {
      return normalizedRu;
    }
    if (event.code in RU_CODE_MAP) {
      return RU_CODE_MAP[event.code];
    }
    return null;
  }

  if (/^[A-Z]$/.test(rawKey)) {
    return rawKey;
  }
  if (/^Key[A-Z]$/.test(event.code)) {
    return event.code.slice(3);
  }
  return null;
}

export function getRuQwertyHint(ruChar: string): string | null {
  for (const [code, mapped] of Object.entries(RU_CODE_MAP)) {
    if (mapped === ruChar && code.startsWith('Key')) {
      return code.slice(3);
    }
  }
  const specials: Record<string, string> = {
    'Х': '[',
    'Ъ': ']',
    'Ж': ';',
    'Э': '\'',
    'Б': ',',
    'Ю': '.',
  };
  return specials[ruChar] ?? null;
}
