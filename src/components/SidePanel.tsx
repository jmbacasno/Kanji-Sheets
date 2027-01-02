import { useState } from 'react';
import { X } from 'lucide-react';
import type { KanjiEntry } from '@/types/kanji';
import type { PracticeSheetOptions, SavedSheetPreset } from '@/types/sheet';
import { KanjiPickerPanel } from '@/components/KanjiPickerPanel';
import { SheetOptionsPanel } from '@/components/SheetOptionsPanel';
import { SavedSheetsPanel } from '@/components/SavedSheetsPanel';
import { cn } from '@/utils/cn';

type SideTab = 'kanji' | 'settings' | 'saved';

interface SidePanelProps {
  kanjiList: KanjiEntry[];
  isLoadingKanji: boolean;
  loadError: string | null;
  selectedChars: string[];
  options: PracticeSheetOptions;
  theme: 'light' | 'dark';
  onThemeChange: (next: 'light' | 'dark') => void;
  savedSheets: SavedSheetPreset[];
  onToggleChar: (character: string) => void;
  onAddChars: (characters: string[]) => void;
  onReplaceChars: (characters: string[]) => void;
  onRemoveChar: (character: string) => void;
  onReorderChar: (fromIndex: number, toIndex: number) => void;
  onClearAll: () => void;
  onOptionChange: <K extends keyof PracticeSheetOptions>(
    key: K,
    value: PracticeSheetOptions[K]
  ) => void;
  onResetOptions: () => void;
  onSaveSheet: (name: string) => void;
  onLoadSheet: (preset: SavedSheetPreset) => void;
  onDeleteSheet: (id: string) => void;
  onCloseMobile?: () => void;
}

export function SidePanel({
  kanjiList,
  isLoadingKanji,
  loadError,
  selectedChars,
  options,
  theme,
  onThemeChange,
  savedSheets,
  onToggleChar,
  onAddChars,
  onReplaceChars,
  onRemoveChar,
  onReorderChar,
  onClearAll,
  onOptionChange,
  onResetOptions,
  onSaveSheet,
  onLoadSheet,
  onDeleteSheet,
  onCloseMobile,
}: SidePanelProps) {
  const [activeTab, setActiveTab] = useState<SideTab>('kanji');

  return (
    <aside
      aria-label="Kanji selection and sheet settings"
      className="flex flex-col h-full bg-surface-low border-r border-outline"
    >
      <div className="px-4 pt-3.5 pb-1 flex items-center justify-between gap-2 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-on-surface whitespace-nowrap shrink-0">
          Kanji Sheet
        </span>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close kanji panel"
            className="lg:hidden p-1.5 -mr-1.5 rounded-md text-on-surface-subtle hover:text-on-surface hover:bg-surface-high cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-4 pt-2 pb-0 border-b border-outline flex items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Side panel tabs"
          className="flex items-center gap-5"
        >
          {(
            [
              { id: 'kanji', label: 'Kanji' },
              { id: 'settings', label: 'Settings' },
              { id: 'saved', label: 'Presets' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'relative pb-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center',
                  active
                    ? 'text-on-surface'
                    : 'text-on-surface-subtle hover:text-on-surface'
                )}
              >
                <span>{tab.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4">
        {activeTab === 'kanji' && (
          <>
            {isLoadingKanji ? (
              <div className="py-12 text-center text-sm text-on-surface-subtle">
                Loading kanji dataset…
              </div>
            ) : loadError ? (
              <div className="py-10 px-4 text-center text-sm text-danger bg-danger-container border border-dashed border-danger/35 rounded-lg">
                {loadError}
              </div>
            ) : (
              <KanjiPickerPanel
                kanjiList={kanjiList}
                selectedChars={selectedChars}
                onToggleChar={onToggleChar}
                onAddChars={onAddChars}
                onRemoveChar={onRemoveChar}
                onReorderChar={onReorderChar}
                onClearAll={onClearAll}
              />
            )}
          </>
        )}

        {activeTab === 'settings' && (
          <SheetOptionsPanel
            options={options}
            theme={theme}
            onThemeChange={onThemeChange}
            onChange={onOptionChange}
            onReset={onResetOptions}
          />
        )}

        {activeTab === 'saved' && (
          <SavedSheetsPanel
            savedSheets={savedSheets}
            currentCount={selectedChars.length}
            defaultTitle={options.title}
            onSaveCurrent={onSaveSheet}
            onLoadSheet={onLoadSheet}
            onLoadPresetChars={onReplaceChars}
            onDeleteSheet={onDeleteSheet}
          />
        )}
      </div>
    </aside>
  );
}
