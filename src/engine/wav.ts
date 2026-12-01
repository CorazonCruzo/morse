import type { EncodedMorseToken } from '../data/alphabets';
import type { MorseTimbre } from '../types/morse';
import { computeTokensSchedule } from './audio';

export interface WavRenderOptions {
  wpm: number;
  toneHz: number;
  farnsworthPauseMs?: number;
  timbre?: MorseTimbre;
  etherNoise?: boolean;
  sampleRate?: number;
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/** Synthesizes a 44.1 kHz 16-bit mono PCM WAV buffer for arbitrary Morse tokens. */
export function renderMorseWavBuffer(
  tokens: EncodedMorseToken[],
  options: WavRenderOptions,
): ArrayBuffer {
  const sampleRate = options.sampleRate ?? 44100;
  const leadPaddingMs = 120;
  const tailPaddingMs = 180;
  const timbre = options.timbre ?? 'sine';
  const schedule = computeTokensSchedule(
    tokens,
    options.wpm,
    options.farnsworthPauseMs ?? 0,
  );

  const totalMs = leadPaddingMs + schedule.totalDurationMs + tailPaddingMs;
  const numSamples = Math.max(1, Math.ceil((totalMs / 1000) * sampleRate));
  const pcmFloat = new Float32Array(numSamples);

  if (options.etherNoise) {
    let seed = 0x9e3779b9;
    let smoothed = 0;
    const fadeSamples = Math.min(numSamples / 2, Math.floor(0.08 * sampleRate));

    for (let i = 0; i < numSamples; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      smoothed = 0.88 * smoothed + 0.12 * white;

      let env = 1;
      if (i < fadeSamples) env = i / Math.max(1, fadeSamples);
      else if (i > numSamples - fadeSamples) {
        env = (numSamples - i) / Math.max(1, fadeSamples);
      }

      pcmFloat[i] += smoothed * 0.015 * env;
    }
  }

  const envelopeSec = 0.0045;
  const peakAmp = 0.55;
  const twoPiFreq = 2 * Math.PI * options.toneHz;

  for (const seg of schedule.segments) {
    const segStartSec = (leadPaddingMs + seg.startMs) / 1000;
    const segEndSec = (leadPaddingMs + seg.endMs) / 1000;
    const startIdx = Math.max(0, Math.floor(segStartSec * sampleRate));
    const endIdx = Math.min(
      numSamples - 1,
      Math.ceil((segEndSec + 0.004) * sampleRate),
    );
    const activeDuration = Math.max(0.001, segEndSec - segStartSec);

    for (let i = startIdx; i <= endIdx; i++) {
      const tLocal = i / sampleRate - segStartSec;
      if (tLocal < 0) continue;

      let env = 1;
      if (tLocal < envelopeSec) {
        env = 0.5 - 0.5 * Math.cos((Math.PI * tLocal) / envelopeSec);
      } else if (tLocal > activeDuration - envelopeSec) {
        const rem = Math.max(0, activeDuration + 0.004 - tLocal);
        env = Math.min(1, rem / (envelopeSec + 0.004));
      }

      const phase = twoPiFreq * tLocal;
      let wave = 0;

      if (timbre === 'warm') {
        wave =
          0.82 * Math.sin(phase) +
          0.13 * Math.sin(2 * phase) +
          0.05 * Math.sin(3 * phase);
      } else if (timbre === 'beacon') {
        const bellDecay = 0.65 + 0.35 * Math.exp(-tLocal * 6);
        const triFundamental =
          (2 / Math.PI) * Math.asin(Math.sin(phase));
        wave =
          bellDecay * (0.8 * triFundamental + 0.2 * Math.sin(2 * phase));
      } else {
        wave = Math.sin(phase);
      }

      pcmFloat[i] += wave * peakAmp * env;
    }
  }

  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, pcmFloat[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

/** Triggers browser download of a synthesized WAV buffer. */
export function downloadMorseWav(buffer: ArrayBuffer, filename: string): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
