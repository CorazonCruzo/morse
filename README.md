<div align="center">

# Morse

**An adaptive Morse code trainer in the spirit of Keybr — right in your browser.**

Learn Morse by ear, by sight, and on a telegraph key: characters unlock one by one as your reflex settles,
hints fade away automatically, and a live radio simulator turns your unlocked letters into real words and radiograms.

[**Open Morse → morse.chestnykh.net**](https://morse.chestnykh.net/)

[По-русски](README.ru.md) · [Report a problem](https://github.com/CorazonCruzo/morse/issues) · ⭐ [Star on GitHub](https://github.com/CorazonCruzo/morse)

![Adaptive Morse training screen with Character Ladder, Rhythm Strip, and multi-mode round track](media/trainer.jpg)

</div>

> Morse code is not a lookup table of dots and dashes — it is a language of rhythms. Instead of cramming the whole alphabet at once, **Morse** combines the Koch–Farnsworth method (clean, full-speed character timing from day one) with adaptive progression inspired by [keybr.com](https://www.keybr.com/): you start with just `E` and `T`, and each new letter unlocks automatically once your active letters hit 80% confidence.

## What you can do

- **Adaptive Course (*Practice*).**
  - Starts with 2 symbols (`E`, `T`) and unlocks the next character once active symbols reach **80%** confidence.
  - Tracks accuracy, reaction speed, confused pairs, and slow letter transitions (bigrams), weaving weak spots gently into upcoming short rounds.
  - **Self-fading hints:** new symbols show dot/dash capsules and rhythm cues; as confidence grows, hints fade out before the next letter unlocks.
  - **Three training modes inside one round** (mix any combination with checkboxes):
    1. **Copy by ear** — single letters or whole Farnsworth word groups (*Whole words mode is untimed and graded on accuracy only*).
    2. **Read by sight** — decode highlighted dots and dashes with instant audio feedback on each typed letter.
    3. **Send with key** — straight telegraph key by holding `Space` (short = dot, long = dash) or iambic-style `F` (`·`) / `J` (`−`) buttons.
- **Live Copy Simulator (*Radio*).**
  - Real meaningful words, phrases, and 4–6 word radiograms built **strictly from your unlocked letters** (3,000-word EN & RU frequency lists plus a grammatical phrase builder).
  - Type directly into neutral crossword-style letter cells — `Space` is always play/stop, `Backspace` erases, `?` or `→` skips a missed letter without shifting the rest of the message, and `Tab` jumps to the next word.
  - Zero speed timer and zero impact on main course stats; click any word after checking to replay its Morse rhythm on its own. Optional live shortwave radio static.
- **Custom Text & `.WAV` Studio (*Custom Text*).**
  - Encode any Latin, Cyrillic, numeric, or punctuated phrase with synchronized live highlighting.
  - Choose between three synthesized timbres (`Pure sine`, `Warm`, `Beacon`), tweak WPM, pitch (Hz), Farnsworth pause, and radio static.
  - Export clean **44.1 kHz 16-bit PCM `.WAV`** audio directly in the browser — or send your custom phrase straight into the trainer.
- **Interactive Reference (*Reference*).**
  - Clickable dichotomous SVG Morse tree (left = dot `·`, right = dash `−`) that plays each character and lights up its path from `START`.
  - Searchable character catalog with culturally adapted memory cues for each language:
    - **English:** international CW rhythm (`di-dah`) + NATO/ICAO callwords + rhythmic memory phrases (`CO-ca-CO-la`, `KANG-a-ROO`, `GOD-SAVE-the-QUEEN`).
    - **Español:** classic Hispanic mnemonic words (*la regla de la «O»*: `O` = dash `−`, other vowels = dot `·` — `As-no`, `Co-ca-co-la`, `Li-mo-na-da`, `Ven-ti-la-dor`).
    - **Русский:** classic DOSAAF syllable chants (`ай-даа`, `доо-ми-ки`, `лу-наа-ти-ки`).
- **Stats & Local Privacy (*Stats*).**
  - Per-letter confidence bars, progress sparklines, confusion pairs, slow bigrams, and one-click weak-spot drills.
  - Everything stays in your browser (`localStorage`) — no accounts, servers, or trackers. Export/import your progress as a single JSON file.

<p align="center">
  <img src="media/radio.jpg" width="49%" alt="Radio Copy Simulator with direct-typing letter cells">
  <img src="media/reference.jpg" width="49%" alt="Interactive Dichotomous Morse Tree highlighting the path to R">
</p>

**Languages:** English, Русский, Español — detected automatically from your browser and switchable anytime in the header.

**Alphabets:** International Latin (`A–Z`), Russian Cyrillic (`32 letters`, `Ё → Е`), plus optional digits `0–9`. Keyboard input works across both Latin and Cyrillic layouts without switching OS input language.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Replay signal / play & stop audio (acts as straight telegraph key in *Send with key* mode) |
| `Enter` | Start round from intro card · check answer & advance in *Radio* |
| `?` | Peek at hint in *Practice* · mark a skipped letter in *Radio* |
| `F` / `J` | Dot (`·`) and dash (`−`) in *Send with key* mode |
| `Backspace` / `←` `→` / `Tab` | Erase, move between cells, or jump to the next word in *Radio* |

## Run it locally

Requires Node.js 20+.

```sh
git clone https://github.com/CorazonCruzo/morse.git
cd morse
npm install
npm run dev
```

Then open <http://localhost:5190/>.

```sh
npm run dev      # Vite dev server on port 5190
npm test         # Vitest unit test suite
npm run build    # TypeScript check + production build in dist/
npm run preview  # Preview the production build locally
```

## How it's made

- **UI:** React 19, TypeScript, Vite, Tailwind CSS, [Lucide](https://lucide.dev/) icons.
- **Zero-asset Web Audio engine (`src/engine/audio.ts`):** real-time oscillator synthesis with click-free envelopes, Farnsworth spacing, three timbres, straight-key tone, and procedural filtered radio static.
- **Client-side `.WAV` encoder (`src/engine/wav.ts`):** pure TypeScript 16-bit mono PCM WAV builder with zero external dependencies.
- **Adaptive engine (`src/engine/adaptive.ts`):** Keybr-style confidence, unlock horizon estimation, confusion matrix, bigram tracking, and 6-group stage generation — covered by unit tests in `src/__tests__/morse.test.ts`.

## Credits

- Adaptive progression inspired by [keybr.com](https://www.keybr.com/) and the Koch–Farnsworth CW training method.
- Everyday EN/RU word lists in `src/data/words.ts` are derived from [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles 2018, CC BY-SA 4.0 / MIT).

## License

© 2026 Anastasiia Chestnykh.

- **Code** (`index.html`, `src/`) — [GNU AGPL-3.0-or-later](LICENSE): you may use, modify and share it, and any hosted or derived version must stay open under the same license.
- **Word lists** (`src/data/words.ts`) — derived from [FrequencyWords](https://github.com/hermitdave/FrequencyWords) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) / MIT.

## Contact

Made by **Anastasiia Chestnykh** — [chestnykh.net](https://chestnykh.net/) · [GitHub](https://github.com/CorazonCruzo).
If you find Morse helpful, a ⭐ on GitHub means a lot.
