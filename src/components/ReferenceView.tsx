import { useCallback, useEffect, useMemo, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { formatCodePretty, getSymbolsForAlphabet } from '../data/alphabets';
import { getConfidenceZone } from '../engine/adaptive';
import { morseAudio } from '../engine/audio';
import { getLocalizedSymbolCues, getTranslations } from '../i18n';
import type { ProgressProfile, SymbolDef, UserSettings } from '../types/morse';

interface ReferenceViewProps {
  profile: ProgressProfile;
  settings: UserSettings;
  isDark: boolean;
}

interface TreeNodePos {
  code: string;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  branch?: '.' | '-';
}

function buildBinaryTreePositions(maxDepth = 4): TreeNodePos[] {
  const nodes: TreeNodePos[] = [{ code: '', x: 500, y: 36 }];
  const levelStepY = 82;

  function walk(code: string, x: number, y: number, span: number, depth: number) {
    if (depth >= maxDepth) return;
    const nextY = y + levelStepY;
    const leftX = x - span;
    const rightX = x + span;

    nodes.push({
      code: `${code}.`,
      x: leftX,
      y: nextY,
      parentX: x,
      parentY: y,
      branch: '.',
    });
    nodes.push({
      code: `${code}-`,
      x: rightX,
      y: nextY,
      parentX: x,
      parentY: y,
      branch: '-',
    });

    walk(`${code}.`, leftX, nextY, span / 2, depth + 1);
    walk(`${code}-`, rightX, nextY, span / 2, depth + 1);
  }

  walk('', 500, 36, 240, 0);
  return nodes;
}

export function ReferenceView({ profile, settings, isDark }: ReferenceViewProps) {
  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'unlocked' | 'digits'>('all');
  const [selectedCode, setSelectedCode] = useState<string>('');

  const t = getTranslations(settings.uiLanguage);

  const catalog = useMemo(
    () => getSymbolsForAlphabet(settings.alphabet, true),
    [settings.alphabet],
  );

  const byCode = useMemo(() => {
    const map: Record<string, SymbolDef> = {};
    for (const sym of catalog) {
      map[sym.code] = sym;
    }
    return map;
  }, [catalog]);

  const treeNodes = useMemo(() => buildBinaryTreePositions(4), []);

  const selectedSymbol = selectedCode ? byCode[selectedCode] ?? null : null;
  const selectedCues = selectedSymbol
    ? getLocalizedSymbolCues(selectedSymbol, settings.uiLanguage, settings.alphabet)
    : null;

  const playSymbol = useCallback(
    (sym: SymbolDef) => {
      setSelectedCode(sym.code);
      morseAudio.playCodes([sym.code], {
        wpm: settings.wpm,
        toneHz: settings.toneHz,
        soundEnabled: settings.soundEnabled,
      });
    },
    [settings.wpm, settings.toneHz, settings.soundEnabled],
  );

  // Space replays the currently selected symbol in Reference tree/table
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey || !selectedSymbol) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      e.preventDefault();
      playSymbol(selectedSymbol);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSymbol, playSymbol]);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toUpperCase();
    return catalog.filter((sym) => {
      if (filterKind === 'unlocked' && !profile.symbols[sym.char]?.unlocked) return false;
      if (filterKind === 'digits' && sym.category !== 'digit') return false;
      if (!q) return true;
      const cues = getLocalizedSymbolCues(sym, settings.uiLanguage, settings.alphabet);
      return (
        sym.char.includes(q) ||
        cues.chant.toUpperCase().includes(q) ||
        (cues.memoryCue && cues.memoryCue.toUpperCase().includes(q)) ||
        sym.code.includes(q) ||
        (sym.callword && sym.callword.toUpperCase().includes(q)) ||
        (sym.latinTwin && sym.latinTwin.includes(q)) ||
        (settings.uiLanguage === 'ru' && sym.ruTwin && sym.ruTwin.toUpperCase().includes(q))
      );
    });
  }, [catalog, filterKind, profile.symbols, query, settings.uiLanguage, settings.alphabet]);

  return (
    <div className="space-y-5">
      {/* Interactive Dichotomous Morse Tree */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
              {t.reference.treeTitle}
            </h2>
            <p className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
              {t.reference.treeSubtitle}
            </p>
          </div>
          {selectedSymbol && selectedCues && (
            <div className="flex items-center gap-2 rounded-xl border border-[#DCE3F8] bg-[#EEF2FF] px-3 py-1.5 text-xs dark:border-[#4B68A1] dark:bg-[#1B2E54] dark:text-[#F8FAFC]">
              <span className="font-mono text-sm font-bold text-[#3B5BDB] dark:text-[#93C5FD]">
                {selectedSymbol.display}
              </span>
              <span className="font-mono">{formatCodePretty(selectedSymbol.code)}</span>
              <span className="text-[#5A6270] dark:text-[#DBEAFE]">
                «{selectedCues.chant}»
              </span>
              {selectedCues.memoryCue && settings.uiLanguage !== 'ru' && (
                <span className="text-[#5A6270] dark:text-[#93C5FD]">
                  · {selectedCues.memoryCue}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E6E9EF] bg-[#FAFBFC] p-2 dark:border-[#2E3B54] dark:bg-[#0D1119]">
          <svg viewBox="0 0 1000 390" className="min-w-[740px] w-full h-auto select-none">
            {/* Edges */}
            {treeNodes.map((node) => {
              if (node.parentX === undefined || node.parentY === undefined) return null;
              const isOnPath =
                selectedCode.length > 0 && selectedCode.startsWith(node.code);
              const isDash = node.branch === '-';
              return (
                <line
                  key={`edge-${node.code}`}
                  x1={node.parentX}
                  y1={node.parentY}
                  x2={node.x}
                  y2={node.y}
                  stroke={
                    isOnPath
                      ? isDark
                        ? '#60A5FA'
                        : '#3B5BDB'
                      : isDash
                        ? isDark
                          ? '#4B5D7C'
                          : '#94A3B8'
                        : isDark
                          ? '#394965'
                          : '#CBD5E1'
                  }
                  strokeWidth={isOnPath ? 3 : isDash ? 1.8 : 1.3}
                  strokeDasharray={isDash ? undefined : '4 3'}
                  opacity={isOnPath ? 1 : 0.9}
                />
              );
            })}

            {/* Nodes */}
            {treeNodes.map((node) => {
              if (node.code === '') {
                return (
                  <g key="root">
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={18}
                      fill={isDark ? '#253554' : '#1E232A'}
                      stroke={isDark ? '#60A5FA' : '#1E232A'}
                      strokeWidth={isDark ? 1.5 : 0}
                    />
                    <text
                      x={node.x}
                      y={node.y + 4}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      {t.reference.treeStart}
                    </text>
                    <text
                      x={node.x - 120}
                      y={node.y - 2}
                      textAnchor="end"
                      fontSize="11"
                      fill={isDark ? '#CBD5E1' : '#6B7280'}
                    >
                      {t.reference.treeDot}
                    </text>
                    <text
                      x={node.x + 120}
                      y={node.y - 2}
                      textAnchor="start"
                      fontSize="11"
                      fill={isDark ? '#CBD5E1' : '#6B7280'}
                    >
                      {t.reference.treeDash}
                    </text>
                  </g>
                );
              }

              const sym = byCode[node.code];
              const st = sym ? profile.symbols[sym.char] : undefined;
              const unlocked = Boolean(st?.unlocked);
              const zone = getConfidenceZone(st?.confidence ?? 0);
              const isSelected = selectedCode === node.code;
              const isOnPath =
                selectedCode.length > 0 && selectedCode.startsWith(node.code);

              let fill = isDark ? '#1B2335' : '#F1F3F5';
              let stroke = isDark ? '#3B4C6B' : '#CBD5E1';
              let textColor = isDark ? '#CBD5E1' : '#4B5563';

              if (sym && unlocked) {
                if (zone === 'mastered') {
                  fill = isDark ? '#0D2B1E' : '#EBFBEE';
                  stroke = isDark ? '#34D399' : '#2B8A3E';
                  textColor = isDark ? '#ECFDF5' : '#1E232A';
                } else if (zone === 'learning') {
                  fill = isDark ? '#2D1F0A' : '#FFF9DB';
                  stroke = isDark ? '#FBBF24' : '#E67700';
                  textColor = isDark ? '#FEF3C7' : '#1E232A';
                } else {
                  fill = isDark ? '#33131E' : '#FFF5F5';
                  stroke = isDark ? '#FB7185' : '#E03131';
                  textColor = isDark ? '#FFE4E6' : '#1E232A';
                }
              }

              if (isSelected) {
                fill = isDark ? '#4F75FF' : '#3B5BDB';
                stroke = isDark ? '#93C5FD' : '#3B5BDB';
                textColor = '#FFFFFF';
              } else if (isOnPath) {
                stroke = isDark ? '#60A5FA' : '#3B5BDB';
              }

              return (
                <g
                  key={node.code}
                  onClick={() => sym && playSymbol(sym)}
                  className={sym ? 'cursor-pointer' : ''}
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.code.length === 4 ? 14 : 17}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected || isOnPath ? 2.5 : 1.5}
                  />
                  <text
                    x={node.x}
                    y={node.y + 4.5}
                    textAnchor="middle"
                    fontSize={node.code.length === 4 ? '12' : '13'}
                    fontWeight="700"
                    fill={textColor}
                  >
                    {sym ? sym.display : '·'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <p className="mt-2 text-[11px] text-[#5A6270] dark:text-[#CBD5E1]">
          {settings.alphabet === 'ru' ? t.reference.treeNoteRu : t.reference.treeNoteEn}
        </p>
      </section>

      {/* Searchable Reference Table */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 shadow-sm dark:border-[#303D56] dark:bg-[#151B28]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
            {t.reference.tableTitle}
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#9CA3AF] dark:text-[#94A3B8]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.reference.searchPlaceholder}
                className="rounded-lg border border-[#E6E9EF] bg-[#F8F9FA] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#3B5BDB] dark:border-[#3A4866] dark:bg-[#0D1119] dark:text-[#FFFFFF] dark:placeholder-[#94A3B8] dark:focus:border-[#60A5FA]"
              />
            </div>

            <div className="flex rounded-lg border border-[#E6E9EF] bg-[#F8F9FA] p-0.5 text-xs dark:border-[#3A4866] dark:bg-[#0D1119]">
              {(
                [
                  ['all', t.reference.filterAll],
                  ['unlocked', t.reference.filterUnlocked],
                  ['digits', t.reference.filterDigits],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterKind(id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    filterKind === id
                      ? 'bg-white text-[#1E232A] shadow-sm dark:bg-[#27344E] dark:text-[#FFFFFF]'
                      : 'text-[#6B7280] dark:text-[#CBD5E1]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCatalog.map((sym) => {
            const st = profile.symbols[sym.char];
            const unlocked = Boolean(st?.unlocked);
            const confPct = Math.round((st?.confidence ?? 0) * 100);
            const cues = getLocalizedSymbolCues(sym, settings.uiLanguage, settings.alphabet);

            const metaParts = [
              sym.callword ? `${t.reference.callwordPrefix} ${sym.callword}` : null,
              settings.uiLanguage === 'ru'
                ? sym.latinTwin
                  ? `${t.reference.latinPrefix} ${sym.latinTwin}`
                  : sym.ruTwin
                    ? `${t.reference.ruPrefix} ${sym.ruTwin}`
                    : null
                : cues.memoryCue,
            ].filter(Boolean);

            return (
              <button
                key={sym.char}
                type="button"
                onClick={() => playSymbol(sym)}
                className="flex items-center justify-between rounded-xl border border-[#E6E9EF] bg-[#FAFBFC] p-3 text-left transition hover:border-[#3B5BDB] hover:bg-[#EEF2FF]/40 dark:border-[#303D56] dark:bg-[#111724] dark:hover:border-[#60A5FA] dark:hover:bg-[#19243B]"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6E9EF] bg-white font-mono text-lg font-bold text-[#1E232A] dark:border-[#3E4F70] dark:bg-[#1C2538] dark:text-[#FFFFFF]">
                    {sym.display}
                  </span>
                  <div>
                    <div className="font-mono text-sm font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
                      {formatCodePretty(sym.code)}
                    </div>
                    <div className="text-xs text-[#5A6270] dark:text-[#CBD5E1]">
                      {cues.chant}
                    </div>
                    {metaParts.length > 0 && (
                      <div className="text-[10px] text-[#6B7280] dark:text-[#94A3B8]">
                        {metaParts.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1">
                  <Play className="h-3.5 w-3.5 text-[#3B5BDB] dark:text-[#60A5FA]" />
                  <span className="text-[10px] tabular-nums text-[#6B7280] dark:text-[#CBD5E1]">
                    {unlocked ? `${confPct}%` : t.reference.locked}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Brief History & Mnemonics Card */}
      <section className="rounded-2xl border border-[#E6E9EF] bg-white p-5 text-xs leading-relaxed text-[#4B5563] shadow-sm dark:border-[#303D56] dark:bg-[#151B28] dark:text-[#E2E8F0]">
        <h3 className="mb-2 text-sm font-semibold text-[#1E232A] dark:text-[#FFFFFF]">
          {t.reference.historyTitle}
        </h3>
        <p>{t.reference.historyBody}</p>
      </section>
    </div>
  );
}
