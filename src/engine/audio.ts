import type { EncodedMorseToken } from '../data/alphabets';
import type { MorseTimbre } from '../types/morse';
import { getDotDurationMs } from './keyer';

export interface MorseTimelineSegment {
  charIndex: number;
  elementIndex: number;
  element: '.' | '-';
  startMs: number;
  endMs: number;
}

export interface MorseSchedule {
  segments: MorseTimelineSegment[];
  totalDurationMs: number;
}

export interface TokenTimelineSegment {
  tokenIndex: number;
  elementIndex: number;
  element: '.' | '-';
  startMs: number;
  endMs: number;
}

export interface TokenSchedule {
  segments: TokenTimelineSegment[];
  totalDurationMs: number;
}

export function computeMorseSchedule(
  codes: string[],
  wpm: number,
  farnsworthPauseMs = 0,
): MorseSchedule {
  const dotMs = getDotDurationMs(wpm);
  const dashMs = dotMs * 3;
  const intraGapMs = dotMs;
  const interCharMs = dotMs * 3 + Math.max(0, farnsworthPauseMs);

  const segments: MorseTimelineSegment[] = [];
  let cursorMs = 0;

  for (let charIndex = 0; charIndex < codes.length; charIndex++) {
    const code = codes[charIndex];
    for (let elementIndex = 0; elementIndex < code.length; elementIndex++) {
      const element = code[elementIndex] === '-' ? '-' : '.';
      const duration = element === '.' ? dotMs : dashMs;
      segments.push({
        charIndex,
        elementIndex,
        element,
        startMs: cursorMs,
        endMs: cursorMs + duration,
      });
      cursorMs += duration;
      if (elementIndex < code.length - 1) {
        cursorMs += intraGapMs;
      }
    }
    if (charIndex < codes.length - 1) {
      cursorMs += interCharMs;
    }
  }

  return {
    segments,
    totalDurationMs: cursorMs,
  };
}

/** Computes precise Morse timing including standard 7-dot word gaps for encoded tokens. */
export function computeTokensSchedule(
  tokens: EncodedMorseToken[],
  wpm: number,
  farnsworthPauseMs = 0,
): TokenSchedule {
  const dotMs = getDotDurationMs(wpm);
  const dashMs = dotMs * 3;
  const intraGapMs = dotMs;
  const extraPause = Math.max(0, farnsworthPauseMs);
  const interCharMs = dotMs * 3 + extraPause;
  const wordGapMs = dotMs * 7 + extraPause * 2;

  const segments: TokenTimelineSegment[] = [];
  let cursorMs = 0;
  let pendingWordGap = false;
  let hasEmittedChar = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.kind === 'space') {
      if (hasEmittedChar) pendingWordGap = true;
      continue;
    }

    if (hasEmittedChar) {
      cursorMs += pendingWordGap ? wordGapMs : interCharMs;
      pendingWordGap = false;
    }

    for (let elementIndex = 0; elementIndex < tok.code.length; elementIndex++) {
      const element = tok.code[elementIndex] === '-' ? '-' : '.';
      const duration = element === '.' ? dotMs : dashMs;
      segments.push({
        tokenIndex: tok.index,
        elementIndex,
        element,
        startMs: cursorMs,
        endMs: cursorMs + duration,
      });
      cursorMs += duration;
      if (elementIndex < tok.code.length - 1) {
        cursorMs += intraGapMs;
      }
    }

    hasEmittedChar = true;
  }

  return {
    segments,
    totalDurationMs: cursorMs,
  };
}

export interface PlaybackCallbacks {
  onSegmentStart?: (segment: MorseTimelineSegment) => void;
  onComplete?: () => void;
}

export interface TokenPlaybackCallbacks {
  onSegmentStart?: (segment: TokenTimelineSegment) => void;
  onComplete?: () => void;
}

interface ScheduledNodeGroup {
  oscs: AudioScheduledSourceNode[];
  gain: GainNode;
}

class MorseAudioEngine {
  private ctx: AudioContext | null = null;
  private activeOscillator: OscillatorNode | null = null;
  private activeGain: GainNode | null = null;
  private scheduledTimers: number[] = [];
  private scheduledNodes: ScheduledNodeGroup[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlockAudio(): boolean {
    const ctx = this.ensureContext();
    return ctx !== null;
  }

  public isAudioReady(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public stopSequence(): void {
    for (const timerId of this.scheduledTimers) {
      window.clearTimeout(timerId);
    }
    this.scheduledTimers = [];

    const now = this.ctx?.currentTime ?? 0;
    for (const group of this.scheduledNodes) {
      try {
        if (this.ctx) {
          group.gain.gain.cancelScheduledValues(now);
          const safeVal = Number.isFinite(group.gain.gain.value)
            ? Math.max(0.0001, Math.min(0.25, group.gain.gain.value))
            : 0.0001;
          group.gain.gain.setValueAtTime(safeVal, now);
          group.gain.gain.linearRampToValueAtTime(0.0001, now + 0.005);
        }
        for (const osc of group.oscs) {
          osc.stop(this.ctx ? now + 0.007 : undefined);
        }
      } catch {
        // oscillator already stopped
      }
    }
    this.scheduledNodes = [];
  }

  private scheduleSegmentVoice(
    ctx: AudioContext,
    toneHz: number,
    timbre: MorseTimbre,
    segStartSec: number,
    segEndSec: number,
  ): void {
    const attackSec = 0.004;
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.gain.setValueAtTime(0.0001, Math.max(0, segStartSec - 0.002));
    masterGain.gain.linearRampToValueAtTime(0.22, segStartSec + attackSec);

    const releaseStart = Math.max(segStartSec + attackSec, segEndSec - attackSec);
    if (timbre === 'beacon') {
      masterGain.gain.exponentialRampToValueAtTime(
        0.13,
        Math.max(segStartSec + attackSec + 0.001, releaseStart),
      );
    } else {
      masterGain.gain.setValueAtTime(0.22, releaseStart);
    }
    masterGain.gain.linearRampToValueAtTime(0.0001, segEndSec + 0.004);
    masterGain.connect(ctx.destination);

    const oscs: OscillatorNode[] = [];
    const addPartial = (type: OscillatorType, freq: number, weight: number) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, segStartSec);
      if (weight >= 0.99) {
        osc.connect(masterGain);
      } else {
        const subGain = ctx.createGain();
        subGain.gain.value = weight;
        osc.connect(subGain);
        subGain.connect(masterGain);
      }
      osc.start(segStartSec);
      osc.stop(segEndSec + 0.008);
      oscs.push(osc);
    };

    if (timbre === 'warm') {
      addPartial('sine', toneHz, 0.85);
      addPartial('sine', toneHz * 2, 0.16);
      addPartial('triangle', toneHz * 3, 0.06);
    } else if (timbre === 'beacon') {
      addPartial('triangle', toneHz, 0.82);
      addPartial('sine', toneHz * 2, 0.22);
    } else {
      addPartial('sine', toneHz, 1);
    }

    this.scheduledNodes.push({ oscs, gain: masterGain });
  }

  private scheduleEtherNoise(
    ctx: AudioContext,
    startSec: number,
    endSec: number,
  ): void {
    const durationSec = Math.max(0.15, endSec - startSec + 0.16);
    const sampleCount = Math.max(1, Math.ceil(durationSec * ctx.sampleRate));
    const noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);

    let smoothed = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      smoothed = 0.86 * smoothed + 0.14 * white;
      data[i] = smoothed;
    }

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, startSec);
    filter.Q.setValueAtTime(1.1, startSec);

    const gain = ctx.createGain();
    const fadeSec = Math.min(0.06, durationSec / 4);
    gain.gain.value = 0.0001;
    gain.gain.setValueAtTime(0.0001, Math.max(0, startSec - 0.01));
    gain.gain.linearRampToValueAtTime(0.032, startSec + fadeSec);
    gain.gain.setValueAtTime(0.032, Math.max(startSec + fadeSec, startSec + durationSec - fadeSec));
    gain.gain.linearRampToValueAtTime(0.0001, startSec + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    src.start(startSec);
    src.stop(startSec + durationSec + 0.02);
    this.scheduledNodes.push({ oscs: [src], gain });
  }

  private dispatchScheduledSegments<T extends { startMs: number }>(
    segments: T[],
    totalDurationMs: number,
    options: {
      toneHz: number;
      timbre?: MorseTimbre;
      soundEnabled?: boolean;
      leadInMs: number;
      completePaddingMs: number;
    },
    callbacks: {
      onSegmentStart?: (segment: T) => void;
      onComplete?: () => void;
    },
  ): void {
    const ctx = options.soundEnabled !== false ? this.ensureContext() : null;
    const timbre = options.timbre ?? 'sine';
    const now = ctx ? ctx.currentTime + options.leadInMs / 1000 : 0;

    for (const seg of segments) {
      if (ctx) {
        const startOffset = seg.startMs / 1000;
        const endOffset = (seg as T & { endMs: number }).endMs / 1000;
        this.scheduleSegmentVoice(
          ctx,
          options.toneHz,
          timbre,
          now + startOffset,
          now + endOffset,
        );
      }

      if (callbacks.onSegmentStart && typeof window !== 'undefined') {
        const timerId = window.setTimeout(() => {
          callbacks.onSegmentStart?.(seg);
        }, options.leadInMs + seg.startMs);
        this.scheduledTimers.push(timerId);
      }
    }

    if (callbacks.onComplete && typeof window !== 'undefined') {
      const doneTimer = window.setTimeout(() => {
        callbacks.onComplete?.();
      }, options.leadInMs + totalDurationMs + options.completePaddingMs);
      this.scheduledTimers.push(doneTimer);
    }
  }

  public playCodes(
    codes: string[],
    options: {
      wpm: number;
      toneHz: number;
      farnsworthPauseMs?: number;
      timbre?: MorseTimbre;
      soundEnabled?: boolean;
      leadInMs?: number;
    },
    callbacks: PlaybackCallbacks = {},
  ): MorseSchedule {
    this.stopSequence();
    const schedule = computeMorseSchedule(codes, options.wpm, options.farnsworthPauseMs ?? 0);
    this.dispatchScheduledSegments(
      schedule.segments,
      schedule.totalDurationMs,
      {
        toneHz: options.toneHz,
        timbre: options.timbre,
        soundEnabled: options.soundEnabled,
        leadInMs: options.leadInMs ?? 5,
        completePaddingMs: 12,
      },
      callbacks,
    );
    return schedule;
  }

  public playTokens(
    tokens: EncodedMorseToken[],
    options: {
      wpm: number;
      toneHz: number;
      farnsworthPauseMs?: number;
      timbre?: MorseTimbre;
      etherNoise?: boolean;
      soundEnabled?: boolean;
      leadInMs?: number;
    },
    callbacks: TokenPlaybackCallbacks = {},
  ): TokenSchedule {
    this.stopSequence();
    const schedule = computeTokensSchedule(tokens, options.wpm, options.farnsworthPauseMs ?? 0);
    const leadInMs = options.leadInMs ?? 8;
    const ctx = options.soundEnabled !== false ? this.ensureContext() : null;
    if (ctx && options.etherNoise && schedule.totalDurationMs > 0) {
      const startSec = ctx.currentTime + leadInMs / 1000;
      const endSec = startSec + schedule.totalDurationMs / 1000;
      this.scheduleEtherNoise(ctx, startSec, endSec);
    }
    this.dispatchScheduledSegments(
      schedule.segments,
      schedule.totalDurationMs,
      {
        toneHz: options.toneHz,
        timbre: options.timbre,
        soundEnabled: options.soundEnabled,
        leadInMs,
        completePaddingMs: 16,
      },
      callbacks,
    );
    return schedule;
  }

  public startTone(toneHz: number, soundEnabled = true): void {
    if (!soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopTone();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(toneHz, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.005);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    this.activeOscillator = osc;
    this.activeGain = gain;
  }

  public stopTone(): void {
    if (!this.ctx || !this.activeOscillator || !this.activeGain) {
      this.activeOscillator = null;
      this.activeGain = null;
      return;
    }

    const now = this.ctx.currentTime;
    const osc = this.activeOscillator;
    const gain = this.activeGain;

    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.008);
      osc.stop(now + 0.012);
    } catch {
      // ignore if already stopped
    }

    this.activeOscillator = null;
    this.activeGain = null;
  }

  public playRewardChime(kind: 'clean-round' | 'unlock', soundEnabled = true): void {
    if (!soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes =
      kind === 'unlock'
        ? [523.25, 659.25, 783.99]
        : [523.25, 659.25];
    const stepSec = 0.085;
    const now = ctx.currentTime + 0.02;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * stepSec;
      const end = start + 0.14;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.01);
    });
  }
}

export const morseAudio = new MorseAudioEngine();
