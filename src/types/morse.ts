export type AlphabetId = 'en' | 'ru';

export type UiLanguage = 'en' | 'ru' | 'es';

export type TrainingMode = 'listen' | 'read' | 'key';

export type ListenSubMode = 'symbol' | 'word';

export type HintMode = 'adaptive' | 'always' | 'hidden';

export type ThemeMode = 'system' | 'light' | 'dark';

export type ConfidenceZone = 'weak' | 'learning' | 'mastered';

export type AppTab = 'train' | 'radio' | 'studio' | 'reference' | 'stats';

export type MorseTimbre = 'sine' | 'warm' | 'beacon';

export interface SymbolDef {
  char: string;
  display: string;
  code: string;
  syllables: string[];
  chant: string;
  callword?: string;
  mnemonicEn?: string;
  mnemonicEs?: string;
  latinTwin?: string;
  ruTwin?: string;
  note?: string;
  noteKey?: 'ruYo' | 'ruHardSign';
  category: 'letter' | 'digit';
  neighbors: string[];
}

export interface SymbolStats {
  unlocked: boolean;
  attempts: number;
  correct: number;
  emaAccuracy: number;
  emaReactionMs: number;
  confidence: number;
  bestConfidence: number;
  history: number[];
}

export type CoachBriefKind =
  | 'new-symbol'
  | 'recover'
  | 'confusion-pair'
  | 'weak-bigram'
  | 'focus-boost'
  | 'steady-flow'
  | 'custom-text';

export interface LessonCoachBrief {
  kind: CoachBriefKind;
  headline: string;
  tip: string;
  contrastPair?: [string, string];
  focusChar?: string;
  confidencePct?: number;
  bigramPair?: string;
  bigramMs?: number;
}

export interface BigramStats {
  attempts: number;
  errors: number;
  emaMs: number;
}

export interface ProgressProfile {
  symbols: Record<string, SymbolStats>;
  confusions: Record<string, Record<string, number>>;
  bigrams: Record<string, BigramStats>;
  roundsCompleted: number;
  focusChar: string | null;
}

export interface UserSettings {
  uiLanguage: UiLanguage;
  alphabet: AlphabetId;
  includeDigits: boolean;
  mode: TrainingMode;
  enabledModes: TrainingMode[];
  listenSubMode: ListenSubMode;
  wpm: number;
  farnsworthPauseMs: number;
  toneHz: number;
  hintMode: HintMode;
  soundEnabled: boolean;
  themeMode: ThemeMode;
  keyThresholdMs: number;
  letterCommitGapMs: number;
}

export interface LessonGroup {
  text: string;
  chars: string[];
  isRealWord: boolean;
}

export interface LessonPlan {
  groups: LessonGroup[];
  focusChar: string;
  weakTargets: string[];
  targetedMode: boolean;
  customMode?: boolean;
  customTitle?: string;
  coachBrief: LessonCoachBrief;
}

export interface MorseAppState {
  version: 1;
  defaultAlphabetMigratedToEn?: boolean;
  v2FlowMigrated?: boolean;
  themeSystemMigrated?: boolean;
  multiModeMigrated?: boolean;
  automatismMigrated?: boolean;
  settings: UserSettings;
  profiles: Record<AlphabetId, ProgressProfile>;
}
