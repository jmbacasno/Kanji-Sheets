import { Moon, RotateCcw, Sun } from 'lucide-react';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  type GridStyle,
  type PaperSize,
  type PracticeSheetOptions,
  type TraceGuideMode,
} from '@/types/sheet';
import { cn } from '@/utils/cn';

interface SheetOptionsPanelProps {
  options: PracticeSheetOptions;
  theme: 'light' | 'dark';
  onThemeChange: (next: 'light' | 'dark') => void;
  onChange: <K extends keyof PracticeSheetOptions>(
    key: K,
    value: PracticeSheetOptions[K]
  ) => void;
  onReset: () => void;
}

function SegmentedControl<T extends string | number>({
  label,
  value,
  items,
  onSelect,
}: {
  label: string;
  value: T;
  items: { value: T; label: string }[];
  onSelect: (next: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-on-surface-subtle">{label}</span>
      <div className="grid grid-flow-col auto-cols-fr gap-0.5 p-0.5 bg-surface-high rounded-lg">
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={String(item.value)}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(item.value)}
              className={cn(
                'px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                active
                  ? 'bg-surface-low text-on-surface shadow-xs'
                  : 'text-on-surface-subtle hover:text-on-surface'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onToggle(!checked)}
      className="w-full flex items-center justify-between gap-4 py-3 text-left cursor-pointer group"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-on-surface">{label}</div>
        <div className="text-xs text-on-surface-subtle leading-snug mt-0.5">
          {description}
        </div>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-150',
          checked ? 'bg-primary' : 'bg-outline-strong'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-on-primary shadow-xs transform transition-transform duration-150 mt-0.5',
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          )}
        />
      </span>
    </button>
  );
}

export function SheetOptionsPanel({
  options,
  theme,
  onThemeChange,
  onChange,
  onReset,
}: SheetOptionsPanelProps) {
  const isModified =
    JSON.stringify(options) !== JSON.stringify(DEFAULT_PRACTICE_SHEET_OPTIONS);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="practice-sheet-title"
          className="text-xs font-medium text-on-surface-subtle"
        >
          Sheet title
        </label>
        <input
          id="practice-sheet-title"
          type="text"
          value={options.title}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder="Kanji Practice Sheet"
          className="w-full h-10 px-3 rounded-lg border border-outline bg-surface-low text-sm text-on-surface placeholder:text-on-surface-subtle/80 focus:outline-none focus:ring-2 focus:ring-ring/45 focus:border-outline-strong transition-colors"
        />
      </div>

      <SegmentedControl<PaperSize>
        label="Paper size"
        value={options.paperSize}
        items={[
          { value: 'a4', label: 'A4' },
          { value: 'letter', label: 'US Letter' },
          { value: 'legal', label: 'Legal' },
        ]}
        onSelect={(v) => onChange('paperSize', v)}
      />

      <SegmentedControl<GridStyle>
        label="Guide lines"
        value={options.gridStyle}
        items={[
          { value: 'crosshair', label: 'Cross' },
          { value: 'line', label: 'Line' },
          { value: 'dotted', label: 'Dots' },
          { value: 'blank', label: 'Blank' },
        ]}
        onSelect={(v) => onChange('gridStyle', v)}
      />

      <SegmentedControl<1 | 2 | 3 | 4 | 5>
        label="Practice rows per kanji"
        value={options.rowsPerKanji}
        items={[
          { value: 1, label: '1' },
          { value: 2, label: '2' },
          { value: 3, label: '3' },
          { value: 4, label: '4' },
          { value: 5, label: '5' },
        ]}
        onSelect={(v) => onChange('rowsPerKanji', v)}
      />

      <SegmentedControl<8 | 10 | 12>
        label="Box size"
        value={options.boxesPerRow}
        items={[
          { value: 12, label: 'Small' },
          { value: 10, label: 'Medium' },
          { value: 8, label: 'Large' },
        ]}
        onSelect={(v) => onChange('boxesPerRow', v)}
      />

      <SegmentedControl<TraceGuideMode>
        label="Trace guide"
        value={options.traceGuide}
        items={[
          { value: 'none', label: 'None' },
          { value: '3', label: '3' },
          { value: 'row', label: 'Whole row' },
        ]}
        onSelect={(v) => onChange('traceGuide', v)}
      />

      <div className="divide-y divide-outline border-t border-outline pt-1">
        <ToggleRow
          label="Name & date line"
          description="Show blank Name and Date fields in the sheet header."
          checked={options.showNameDate}
          onToggle={(v) => onChange('showNameDate', v)}
        />
        <ToggleRow
          label="Readings"
          description="Show On'yomi (音) and Kun'yomi (訓) readings."
          checked={options.showReadings}
          onToggle={(v) => onChange('showReadings', v)}
        />
        <ToggleRow
          label="Example word"
          description="Include a common vocabulary word beside the readings."
          checked={options.showExampleWord}
          onToggle={(v) => onChange('showExampleWord', v)}
        />
        <ToggleRow
          label="Stroke order"
          description="Step-by-step KanjiVG diagrams above each practice grid."
          checked={options.showStrokeOrder}
          onToggle={(v) => onChange('showStrokeOrder', v)}
        />
      </div>

      <div className="pt-3 border-t border-outline space-y-1.5">
        <span className="text-xs font-medium text-on-surface-subtle">Theme</span>
        <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-surface-high rounded-lg">
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => onThemeChange('light')}
            className={cn(
              'px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5',
              theme === 'light'
                ? 'bg-surface-low text-on-surface shadow-xs'
                : 'text-on-surface-subtle hover:text-on-surface'
            )}
          >
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Light</span>
          </button>
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => onThemeChange('dark')}
            className={cn(
              'px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5',
              theme === 'dark'
                ? 'bg-surface-low text-on-surface shadow-xs'
                : 'text-on-surface-subtle hover:text-on-surface'
            )}
          >
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {isModified && (
        <div className="pt-2 border-t border-outline">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-subtle hover:text-on-surface transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset defaults</span>
          </button>
        </div>
      )}
    </div>
  );
}
