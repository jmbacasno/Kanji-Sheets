import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  type GridStyle,
  type PaperSize,
  type PracticeSheetOptions,
} from '@/types/sheet';
import { cn } from '@/utils/cn';

interface SheetOptionsPanelProps {
  options: PracticeSheetOptions;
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
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="grid grid-flow-col auto-cols-fr gap-0.5 p-0.5 bg-muted rounded-lg">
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
                  ? 'bg-panel text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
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
        <div className="text-sm font-medium text-foreground">{label}</div>
        <div className="text-xs text-muted-foreground leading-snug mt-0.5">
          {description}
        </div>
      </div>
      <span
        aria-hidden="true"
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-150',
          checked ? 'bg-[#A92F25]' : 'bg-border'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-white shadow-xs transform transition-transform duration-150 mt-0.5',
            checked ? 'translate-x-4.5' : 'translate-x-0.5'
          )}
        />
      </span>
    </button>
  );
}

export function SheetOptionsPanel({
  options,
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
          className="text-xs font-medium text-muted-foreground"
        >
          Sheet title
        </label>
        <input
          id="practice-sheet-title"
          type="text"
          value={options.title}
          onChange={(e) => onChange('title', e.target.value)}
          placeholder="Kanji Practice Sheet"
          className="w-full h-10 px-3 rounded-lg border border-border bg-panel text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition-colors"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SegmentedControl<PaperSize>
          label="Paper size"
          value={options.paperSize}
          items={[
            { value: 'a4', label: 'A4' },
            { value: 'letter', label: 'US Letter' },
          ]}
          onSelect={(v) => onChange('paperSize', v)}
        />

        <SegmentedControl<GridStyle>
          label="Guide lines"
          value={options.gridStyle}
          items={[
            { value: 'crosshair', label: 'Cross' },
            { value: 'dotted', label: 'Dots' },
            { value: 'blank', label: 'Blank' },
          ]}
          onSelect={(v) => onChange('gridStyle', v)}
        />
      </div>

      <SegmentedControl<1 | 2 | 3>
        label="Practice rows per kanji"
        value={options.rowsPerKanji}
        items={[
          { value: 1, label: '1 row' },
          { value: 2, label: '2 rows' },
          { value: 3, label: '3 rows' },
        ]}
        onSelect={(v) => onChange('rowsPerKanji', v)}
      />

      <div className="grid grid-cols-2 gap-3">
        <SegmentedControl<8 | 10 | 12>
          label="Boxes per row"
          value={options.boxesPerRow}
          items={[
            { value: 8, label: '8' },
            { value: 10, label: '10' },
            { value: 12, label: '12' },
          ]}
          onSelect={(v) => onChange('boxesPerRow', v)}
        />

        <SegmentedControl<0 | 2 | 3 | 4>
          label="Trace guides"
          value={options.traceCount}
          items={[
            { value: 0, label: '0' },
            { value: 2, label: '2' },
            { value: 3, label: '3' },
            { value: 4, label: '4' },
          ]}
          onSelect={(v) => onChange('traceCount', v)}
        />
      </div>

      <div className="divide-y divide-border border-t border-border pt-1">
        <ToggleRow
          label="Stroke order strip"
          description="Step-by-step KanjiVG diagrams above each practice grid."
          checked={options.showStrokeOrder}
          onToggle={(v) => onChange('showStrokeOrder', v)}
        />
        <ToggleRow
          label="Readings & meaning"
          description="Show English meanings, On'yomi, Kun'yomi, and stroke count."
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
          label="Name & date line"
          description="Show blank Name and Date fields in the sheet header."
          checked={options.showNameDate}
          onToggle={(v) => onChange('showNameDate', v)}
        />
      </div>

      {isModified && (
        <div className="pt-2 border-t border-border">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset defaults</span>
          </button>
        </div>
      )}
    </div>
  );
}
