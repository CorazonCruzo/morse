import { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  BookOpen,
  Headphones,
  Monitor,
  Moon,
  Music,
  Radio,
  Settings2,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AlphabetId, AppTab, HintMode, ThemeMode, UserSettings } from '../types/morse';
import { getDotDurationMs } from '../engine/keyer';

interface HeaderBarProps {
  settings: UserSettings;
  isDark: boolean;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export function HeaderBar({
  settings,
  isDark,
  activeTab,
  onTabChange,
  onUpdateSettings,
}: HeaderBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [popoverAlign, setPopoverAlign] = useState<'left' | 'right'>('right');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;

    function updateAlignment() {
      const rect = popoverRef.current?.getBoundingClientRect();
      if (!rect) return;
      // w-80 = 320px; align to left edge when controls wrapped near the left side
      setPopoverAlign(rect.right < 336 ? 'left' : 'right');
    }

    function handleOutsideClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
      }
    }

    updateAlignment();
    window.addEventListener('resize', updateAlignment);
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateAlignment);
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  const dotMs = getDotDurationMs(settings.wpm);

  const tabs: { id: AppTab; label: string; icon: typeof Radio }[] = [
    { id: 'train', label: 'Тренировка', icon: Radio },
    { id: 'radio', label: 'Эфир', icon: Headphones },
    { id: 'studio', label: 'Свой текст', icon: Music },
    { id: 'reference', label: 'Справочник', icon: BookOpen },
    { id: 'stats', label: 'Статистика', icon: BarChart2 },
  ];

  const hintOptions: { id: HintMode; label: string }[] = [
    { id: 'adaptive', label: 'Адаптивно' },
    { id: 'always', label: 'Всегда' },
    { id: 'hidden', label: 'Скрыть' },
  ];

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'system', label: 'Система' },
    { id: 'dark', label: 'Тёмная' },
    { id: 'light', label: 'Светлая' },
  ];

  function cycleThemeMode() {
    const order: ThemeMode[] = ['system', 'dark', 'light'];
    const next = order[(order.indexOf(settings.themeMode) + 1) % order.length];
    onUpdateSettings({ themeMode: next });
  }

  const themeTitle =
    settings.themeMode === 'system'
      ? `Тема: как в системе (${isDark ? 'тёмная' : 'светлая'})`
      : settings.themeMode === 'dark'
        ? 'Тема: тёмная'
        : 'Тема: светлая';

  return (
    <header className="relative z-50 border-b border-[#E6E9EF] bg-white/95 backdrop-blur dark:border-[#2C374E] dark:bg-[#111623]/95">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        {/* Brand + Alphabet switch */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTabChange('train')}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-7 items-center gap-1 rounded-lg bg-[#1E232A] px-2 font-mono text-xs font-semibold text-white dark:bg-[#4F75FF] dark:shadow-[0_0_14px_rgba(79,117,255,0.45)]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
              <span className="inline-block h-1.5 w-4 rounded-full bg-current" />
            </span>
            <span className="text-base font-semibold tracking-tight text-[#1E232A] dark:text-[#FFFFFF]">
              Морзе
            </span>
          </button>

          <div className="flex items-center rounded-lg border border-[#E6E9EF] bg-[#F8F9FA] p-0.5 text-xs dark:border-[#2E3A52] dark:bg-[#0B0F17]">
            {(['en', 'ru'] as AlphabetId[]).map((alpha) => {
              const active = settings.alphabet === alpha;
              return (
                <button
                  key={alpha}
                  type="button"
                  onClick={() => onUpdateSettings({ alphabet: alpha })}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    active
                      ? 'bg-white text-[#1E232A] shadow-sm dark:bg-[#27344E] dark:text-[#FFFFFF] dark:ring-1 dark:ring-[#4A5E87]'
                      : 'text-[#6B7280] hover:text-[#1E232A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]'
                  }`}
                >
                  {alpha === 'en' ? 'Латиница' : 'Русский'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onUpdateSettings({ includeDigits: !settings.includeDigits })}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              settings.includeDigits
                ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#BFDBFE]'
                : 'border-[#E6E9EF] bg-white text-[#6B7280] hover:border-[#CBD5E1] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#CBD5E1] dark:hover:border-[#60A5FA] dark:hover:text-[#FFFFFF]'
            }`}
          >
            + Цифры 0–9
          </button>
        </div>

        {/* Navigation tabs */}
        <nav className="flex items-center gap-1 rounded-lg bg-[#F3F5F8] p-1 text-xs dark:border dark:border-[#2E3A52] dark:bg-[#0B0F17]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                  active
                    ? 'bg-white text-[#1E232A] shadow-sm dark:bg-[#27344E] dark:text-[#FFFFFF] dark:ring-1 dark:ring-[#4A5E87]'
                    : 'text-[#5A6270] hover:text-[#1E232A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Controls */}
        <div className="relative flex items-center gap-1.5" ref={popoverRef}>
          <button
            type="button"
            onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            title={settings.soundEnabled ? 'Выключить звук' : 'Включить звук'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E9EF] bg-white text-[#4B5563] transition hover:border-[#CBD5E1] hover:text-[#1E232A] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F1F5F9] dark:hover:border-[#60A5FA]"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#E03131] dark:text-[#FB7185]" />
            )}
          </button>

          <button
            type="button"
            onClick={cycleThemeMode}
            title={themeTitle}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6E9EF] bg-white text-[#4B5563] transition hover:border-[#CBD5E1] hover:text-[#1E232A] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F1F5F9] dark:hover:border-[#60A5FA]"
          >
            {settings.themeMode === 'system' ? (
              <Monitor className="h-4 w-4 text-[#3B5BDB] dark:text-[#93C5FD]" />
            ) : settings.themeMode === 'dark' ? (
              <Moon className="h-4 w-4 text-[#93C5FD]" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
              settingsOpen
                ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#3B5BDB] dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#BFDBFE]'
                : 'border-[#E6E9EF] bg-white text-[#4B5563] hover:border-[#CBD5E1] dark:border-[#3A4866] dark:bg-[#1C2436] dark:text-[#F1F5F9] dark:hover:border-[#60A5FA]'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="tabular-nums">{settings.wpm} WPM</span>
          </button>

          {settingsOpen && (
            <div
              className={`absolute top-10 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E6E9EF] bg-white p-4 shadow-xl dark:border-[#3A4866] dark:bg-[#1B2335] dark:shadow-[0_20px_48px_rgba(0,0,0,0.7)] ${
                popoverAlign === 'left' ? 'left-0' : 'right-0'
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] dark:text-[#CBD5E1]">
                  Параметры курса
                </h3>
                <span className="font-mono text-[11px] text-[#6B7280] dark:text-[#CBD5E1]">
                  1 точка = {dotMs} мс
                </span>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <div className="mb-1.5 font-medium dark:text-[#F8FAFC]">Оформление</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F5F8] p-1 dark:border dark:border-[#2E3A52] dark:bg-[#0D1119]">
                    {themeOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ themeMode: opt.id })}
                        className={`rounded-md py-1 text-center font-medium transition ${
                          settings.themeMode === opt.id
                            ? 'bg-white text-[#1E232A] shadow-sm dark:bg-[#27344E] dark:text-[#FFFFFF]'
                            : 'text-[#6B7280] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <div className="mb-1 flex justify-between font-medium dark:text-[#F8FAFC]">
                    <span>Скорость знака (Кох)</span>
                    <span className="font-mono tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                      {settings.wpm} WPM
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={30}
                    step={1}
                    value={settings.wpm}
                    onChange={(e) => onUpdateSettings({ wpm: Number(e.target.value) })}
                    className="w-full accent-[#4F75FF]"
                  />
                </label>

                <label className="block">
                  <div className="mb-1 flex justify-between font-medium dark:text-[#F8FAFC]">
                    <span>Пауза между знаками (Фарнсворт)</span>
                    <span className="font-mono tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                      +{settings.farnsworthPauseMs} мс
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={900}
                    step={40}
                    value={settings.farnsworthPauseMs}
                    onChange={(e) => onUpdateSettings({ farnsworthPauseMs: Number(e.target.value) })}
                    className="w-full accent-[#4F75FF]"
                  />
                </label>

                <label className="block">
                  <div className="mb-1 flex justify-between font-medium dark:text-[#F8FAFC]">
                    <span>Частота тона</span>
                    <span className="font-mono tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                      {settings.toneHz} Гц
                    </span>
                  </div>
                  <input
                    type="range"
                    min={450}
                    max={850}
                    step={25}
                    value={settings.toneHz}
                    onChange={(e) => onUpdateSettings({ toneHz: Number(e.target.value) })}
                    className="w-full accent-[#4F75FF]"
                  />
                </label>

                <div>
                  <div className="mb-1.5 font-medium dark:text-[#F8FAFC]">Подсказки и напевы</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3F5F8] p-1 dark:border dark:border-[#2E3A52] dark:bg-[#0D1119]">
                    {hintOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ hintMode: opt.id })}
                        className={`rounded-md py-1 text-center font-medium transition ${
                          settings.hintMode === opt.id
                            ? 'bg-white text-[#1E232A] shadow-sm dark:bg-[#27344E] dark:text-[#FFFFFF]'
                            : 'text-[#6B7280] dark:text-[#CBD5E1]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <div className="mb-1 flex justify-between font-medium dark:text-[#F8FAFC]">
                    <span>Граница точка / тире (прямой ключ)</span>
                    <span className="font-mono tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                      {settings.keyThresholdMs} мс
                    </span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={260}
                    step={10}
                    value={settings.keyThresholdMs}
                    onChange={(e) => onUpdateSettings({ keyThresholdMs: Number(e.target.value) })}
                    className="w-full accent-[#4F75FF]"
                  />
                </label>

                <label className="block">
                  <div className="mb-1 flex justify-between font-medium dark:text-[#F8FAFC]">
                    <span>Пауза фиксации буквы при передаче</span>
                    <span className="font-mono tabular-nums text-[#3B5BDB] dark:text-[#93C5FD]">
                      {settings.letterCommitGapMs} мс
                    </span>
                  </div>
                  <input
                    type="range"
                    min={280}
                    max={900}
                    step={40}
                    value={settings.letterCommitGapMs}
                    onChange={(e) => onUpdateSettings({ letterCommitGapMs: Number(e.target.value) })}
                    className="w-full accent-[#4F75FF]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
