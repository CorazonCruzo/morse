import { useRef, useState } from 'react';
import { Download, Target, Trash2, Upload } from 'lucide-react';
import { formatCodePretty, getSymbolMap, getSymbolsForAlphabet } from '../data/alphabets';
import {
  CONFIDENCE_UNLOCK_THRESHOLD,
  getConfidenceZone,
  getTopConfusions,
  getWeakBigrams,
} from '../engine/adaptive';
import { getTranslations } from '../i18n';
import type { MorseAppState, ProgressProfile, UserSettings } from '../types/morse';

interface StatsViewProps {
  state: MorseAppState;
  profile: ProgressProfile;
  settings: UserSettings;
  isDark: boolean;
  onTrainWeakSpots: () => void;
  onImportState: (next: MorseAppState) => void;
  onResetProfile: () => void;
}

function Sparkline({ values, isDark }: { values: number[]; isDark: boolean }) {
  if (values.length < 2) {
    return <span className="text-[10px] text-[#9CA3AF] dark:text-[#64748B]">—</span>;
  }
  const w = 64;
  const h = 18;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - Math.max(0.05, Math.min(1, v)) * (h - 2) - 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={isDark ? '#748FFC' : '#3B5BDB'}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function StatsView({
  state,
  profile,
  settings,
  isDark,
  onTrainWeakSpots,
  onImportState,
  onResetProfile,
}: StatsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = getTranslations(settings.uiLanguage);

  const catalog = getSymbolsForAlphabet(settings.alphabet, settings.includeDigits);
  const symbolMap = getSymbolMap(settings.alphabet, true);
  const unlocked = catalog.filter((s) => profile.symbols[s.char]?.unlocked);
  const unlockedSet = new Set(unlocked.map((s) => s.char));

  const totalAttempts = unlocked.reduce(
    (sum, s) => sum + (profile.symbols[s.char]?.attempts ?? 0),
    0,
  );
  const totalCorrect = unlocked.reduce(
    (sum, s) => sum + (profile.symbols[s.char]?.correct ?? 0),
    0,
  );
  const overallAcc = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const avgConf =
    unlocked.length > 0
      ? Math.round(
          (unlocked.reduce((s, sym) => s + (profile.symbols[sym.char]?.confidence ?? 0), 0) /
            unlocked.length) *
            100,
        )
      : 0;

  const triedSymbols = unlocked.filter((s) => (profile.symbols[s.char]?.attempts ?? 0) > 0);
  const avgReactionMs =
    triedSymbols.length > 0
      ? Math.round(
          triedSymbols.reduce(
            (s, sym) => s + (profile.symbols[sym.char]?.emaReactionMs ?? 0),
            0,
          ) / triedSymbols.length,
        )
      : 0;

  const confusions = getTopConfusions(profile, 6);
  const weakBigrams = getWeakBigrams(profile, unlockedSet, 6);

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `morse-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as MorseAppState;
        if (!parsed || parsed.version !== 1 || !parsed.profiles?.ru || !parsed.profiles?.en) {
          throw new Error(t.stats.importUnsupported);
        }
        onImportState(parsed);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : t.stats.importReadError);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const alphabetLabel =
    settings.alphabet === 'ru'
      ? t.header.alphabetRu.toLowerCase()
      : t.header.alphabetEn.toLowerCase();

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6E9EF] bg-white p-4 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
          <div className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
            {t.stats.unlockedSymbols}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1E232A] dark:text-[#FFFFFF]">
            {unlocked.length} / {catalog.length}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
            {t.stats.roundsCompleted} {profile.roundsCompleted}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E9EF] bg-white p-4 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
          <div className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
            {t.stats.avgConfidence}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
            {avgConf}%
          </div>
          <div className="mt-1 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
            {t.stats.unlockThreshold(Math.round(CONFIDENCE_UNLOCK_THRESHOLD * 100))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E9EF] bg-white p-4 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
          <div className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">{t.stats.accuracy}</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#2B8A3E] dark:text-[#4ADE80]">
            {totalAttempts > 0 ? `${overallAcc}%` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
            {t.stats.totalAttempts} {totalAttempts}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E9EF] bg-white p-4 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
          <div className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
            {t.stats.avgReaction}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1E232A] dark:text-[#FFFFFF]">
            {avgReactionMs > 0 ? `${avgReactionMs} ${t.unitMs}` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-[#6B7280] dark:text-[#94A3B8]">
            {t.stats.speedGoal}
          </div>
        </div>
      </div>

      {/* Weak Spots & Confusions */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
              {t.stats.weakSpotsTitle}
            </h2>
            <p className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
              {t.stats.weakSpotsDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={onTrainWeakSpots}
            className="flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#324EC2] dark:bg-[#4F75FF] dark:hover:bg-[#6688FF]"
          >
            <Target className="h-3.5 w-3.5" />
            {t.stats.trainWeakBtn}
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#E6E9EF] bg-[#FAFBFC] p-3.5 dark:border-[#2E3B54] dark:bg-[#0D1119]">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5A6270] dark:text-[#CBD5E1]">
              {t.stats.oftenConfused}
            </h3>
            {confusions.length === 0 ? (
              <p className="text-xs text-[#6B7280] dark:text-[#CBD5E1]">
                {t.stats.noConfusions}
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {confusions.map((c) => {
                  const exp = symbolMap[c.expected];
                  const act = symbolMap[c.actual];
                  return (
                    <li
                      key={`${c.expected}-${c.actual}`}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 dark:border dark:border-[#303D56] dark:bg-[#151B28]"
                    >
                      <span>
                        <strong>{exp?.display ?? c.expected}</strong>{' '}
                        <span className="font-mono text-[#6B7280] dark:text-[#CBD5E1]">
                          ({exp ? formatCodePretty(exp.code) : ''})
                        </span>{' '}
                        {t.stats.confusedArrow} <strong>{act?.display ?? c.actual}</strong>{' '}
                        <span className="font-mono text-[#6B7280] dark:text-[#CBD5E1]">
                          ({act ? formatCodePretty(act.code) : ''})
                        </span>
                      </span>
                      <span className="font-mono font-semibold text-[#E03131] dark:text-[#FDA4AF]">
                        ×{c.score.toFixed(1)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#E6E9EF] bg-[#FAFBFC] p-3.5 dark:border-[#2E3B54] dark:bg-[#0D1119]">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5A6270] dark:text-[#CBD5E1]">
              {t.stats.weakBigrams}
            </h3>
            {weakBigrams.length === 0 ? (
              <p className="text-xs text-[#6B7280] dark:text-[#CBD5E1]">
                {t.stats.noBigrams}
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {weakBigrams.map((bg) => (
                  <li
                    key={bg.pair}
                    className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 dark:border dark:border-[#303D56] dark:bg-[#151B28]"
                  >
                    <span className="font-mono text-sm font-semibold">{bg.pair}</span>
                    <span className="tabular-nums text-[#6B7280] dark:text-[#CBD5E1]">
                      {t.stats.errorsLabel} {Math.round(bg.errorRate * 100)}% · {bg.emaMs} {t.unitMs}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Per-symbol Keybr-style breakdown */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
        <h2 className="mb-3 text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
          {t.stats.perSymbolTitle}
        </h2>
        <div className="space-y-2">
          {unlocked.map((sym) => {
            const st = profile.symbols[sym.char];
            const conf = st?.confidence ?? 0;
            const zone = getConfidenceZone(conf);
            const pct = Math.round(conf * 100);
            const accPct = st && st.attempts > 0 ? Math.round(st.emaAccuracy * 100) : 0;

            const barColor =
              zone === 'mastered'
                ? 'bg-[#2B8A3E] dark:bg-[#34D399]'
                : zone === 'learning'
                  ? 'bg-[#E67700] dark:bg-[#FBBF24]'
                  : 'bg-[#E03131] dark:bg-[#FB7185]';

            return (
              <div
                key={sym.char}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E6E9EF] bg-[#FAFBFC] px-3 py-2 text-xs dark:border-[#2E3B54] dark:bg-[#0D1119]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E9EF] bg-white font-mono text-sm font-bold dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#FFFFFF]">
                  {sym.display}
                </span>
                <span className="w-20 font-mono text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
                  {formatCodePretty(sym.code)}
                </span>

                <div className="min-w-[140px] flex-1">
                  <div className="h-2 overflow-hidden rounded-full bg-[#E6E9EF] dark:bg-[#232D42]">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>

                <span className="w-10 text-right font-mono font-semibold tabular-nums dark:text-[#FFFFFF]">
                  {pct}%
                </span>
                <span className="w-24 text-right tabular-nums text-[#5A6270] dark:text-[#CBD5E1]">
                  {st && st.attempts > 0
                    ? `${accPct}% · ${st.emaReactionMs}${t.unitMs}`
                    : t.stats.noAttempts}
                </span>
                <div className="hidden sm:block">
                  <Sparkline values={st?.history ?? []} isDark={isDark} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Export / Import / Reset */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E9EF] bg-white p-4 text-xs shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 rounded-lg border border-[#E6E9EF] bg-white px-3 py-1.5 font-medium text-[#1E232A] hover:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
          >
            <Download className="h-3.5 w-3.5" />
            {t.stats.exportJson}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[#E6E9EF] bg-white px-3 py-1.5 font-medium text-[#1E232A] hover:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F8FAFC] dark:hover:border-[#60A5FA]"
          >
            <Upload className="h-3.5 w-3.5" />
            {t.stats.importJson}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          {importError && <span className="text-[#E03131] dark:text-[#FDA4AF]">{importError}</span>}
        </div>

        <div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#FAD2D2] px-3 py-1.5 font-medium text-[#E03131] hover:bg-[#FFF5F5] dark:border-[#FB7185]/70 dark:bg-[#33131E] dark:text-[#FECDD3] dark:hover:bg-[#471A2A]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.stats.resetBtn(alphabetLabel)}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-[#E03131] dark:text-[#FDA4AF]">{t.stats.confirmReset}</span>
              <button
                type="button"
                onClick={() => {
                  onResetProfile();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-[#E03131] px-2.5 py-1 font-semibold text-white"
              >
                {t.stats.confirmResetYes}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[#E6E9EF] px-2.5 py-1 dark:border-[#3A4866] dark:text-[#F8FAFC]"
              >
                {t.stats.cancel}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
