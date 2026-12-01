import type { SymbolDef } from '../types/morse';

export function getDotDurationMs(wpm: number): number {
  const safeWpm = Math.max(5, Math.min(40, wpm));
  return Math.round(1200 / safeWpm);
}

export function classifyPressDuration(durationMs: number, thresholdMs = 160): '.' | '-' {
  return durationMs < thresholdMs ? '.' : '-';
}

export function codeToSymbol(code: string, symbols: SymbolDef[]): SymbolDef | null {
  if (!code) return null;
  return symbols.find((sym) => sym.code === code) ?? null;
}
