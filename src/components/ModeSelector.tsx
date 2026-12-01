import { Check, Ear, Eye, Radio } from 'lucide-react';
import { getTranslations } from '../i18n';
import type { ListenSubMode, TrainingMode, UiLanguage } from '../types/morse';

interface ModeSelectorProps {
  uiLanguage: UiLanguage;
  enabledModes: TrainingMode[];
  listenSubMode: ListenSubMode;
  onToggleMode: (mode: TrainingMode) => void;
  onListenSubModeChange: (sub: ListenSubMode) => void;
}

export function ModeSelector({
  uiLanguage,
  enabledModes,
  listenSubMode,
  onToggleMode,
  onListenSubModeChange,
}: ModeSelectorProps) {
  const t = getTranslations(uiLanguage);
  const modes: { id: TrainingMode; label: string; desc: string; icon: typeof Ear }[] = [
    {
      id: 'listen',
      label: t.modeSelector.modes.listen.label,
      desc: t.modeSelector.modes.listen.desc,
      icon: Ear,
    },
    {
      id: 'read',
      label: t.modeSelector.modes.read.label,
      desc: t.modeSelector.modes.read.desc,
      icon: Eye,
    },
    {
      id: 'key',
      label: t.modeSelector.modes.key.label,
      desc: t.modeSelector.modes.key.desc,
      icon: Radio,
    },
  ];

  const hasListen = enabledModes.includes('listen');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#5A6270] dark:text-[#CBD5E1]">
          {t.modeSelector.inOneLevel}
        </span>

        {modes.map((m) => {
          const Icon = m.icon;
          const checked = enabledModes.includes(m.id);
          const isOnlyChecked = checked && enabledModes.length === 1;

          return (
            <button
              key={m.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              onClick={() => onToggleMode(m.id)}
              title={
                isOnlyChecked
                  ? t.modeSelector.mustKeepOne
                  : checked
                    ? t.modeSelector.removeMode(m.label)
                    : t.modeSelector.addMode(m.label)
              }
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                checked
                  ? 'border-[#3B5BDB] bg-[#EEF2FF] text-[#1E232A] shadow-sm dark:border-[#60A5FA] dark:bg-[#1B2E54] dark:text-[#FFFFFF] dark:ring-1 dark:ring-[#60A5FA]/35'
                  : 'border-[#E6E9EF] bg-white text-[#5A6270] hover:border-[#CBD5E1] hover:text-[#1E232A] dark:border-[#303D56] dark:bg-[#151B28] dark:text-[#CBD5E1] dark:hover:border-[#4B6088] dark:hover:text-[#FFFFFF]'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                  checked
                    ? 'border-[#3B5BDB] bg-[#3B5BDB] text-white dark:border-[#60A5FA] dark:bg-[#4F75FF]'
                    : 'border-[#CBD5E1] bg-white dark:border-[#4B5E82] dark:bg-[#0D1119]'
                }`}
              >
                {checked && <Check className="h-3 w-3 stroke-[3]" />}
              </span>

              <Icon
                className={`h-4 w-4 shrink-0 ${
                  checked ? 'text-[#3B5BDB] dark:text-[#93C5FD]' : 'text-[#6B7280] dark:text-[#94A3B8]'
                }`}
              />
              <div>
                <div className="text-xs font-semibold leading-tight">{m.label}</div>
                <div
                  className={`text-[11px] ${
                    checked ? 'text-[#4B5563] dark:text-[#DBEAFE]' : 'text-[#6B7280] dark:text-[#94A3B8]'
                  }`}
                >
                  {m.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {hasListen && (
        <div className="flex items-center gap-1 rounded-xl border border-[#E6E9EF] bg-white p-1 text-xs dark:border-[#303D56] dark:bg-[#151B28]">
          <button
            type="button"
            onClick={() => onListenSubModeChange('symbol')}
            className={`rounded-lg px-2.5 py-1 font-medium transition ${
              listenSubMode === 'symbol'
                ? 'bg-[#1E232A] text-white dark:bg-[#4F75FF] dark:text-white'
                : 'text-[#6B7280] hover:text-[#1E232A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]'
            }`}
          >
            {t.modeSelector.bySymbol}
          </button>
          <button
            type="button"
            title={t.modeSelector.byWordTitle}
            onClick={() => onListenSubModeChange('word')}
            className={`rounded-lg px-2.5 py-1 font-medium transition ${
              listenSubMode === 'word'
                ? 'bg-[#1E232A] text-white dark:bg-[#4F75FF] dark:text-white'
                : 'text-[#6B7280] hover:text-[#1E232A] dark:text-[#CBD5E1] dark:hover:text-[#FFFFFF]'
            }`}
          >
            {t.modeSelector.byWord}
          </button>
        </div>
      )}
    </div>
  );
}
