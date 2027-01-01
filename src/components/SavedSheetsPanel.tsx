import { useState } from 'react';
import { FolderOpen, Save, Trash2 } from 'lucide-react';
import type { SavedSheetPreset } from '@/types/sheet';
import { QUICK_KANJI_SETS } from '@/data/presets';

interface SavedSheetsPanelProps {
  savedSheets: SavedSheetPreset[];
  currentCount: number;
  defaultTitle: string;
  onSaveCurrent: (name: string) => void;
  onLoadSheet: (preset: SavedSheetPreset) => void;
  onLoadPresetChars: (chars: string[]) => void;
  onDeleteSheet: (id: string) => void;
}

export function SavedSheetsPanel({
  savedSheets,
  currentCount,
  defaultTitle,
  onSaveCurrent,
  onLoadSheet,
  onLoadPresetChars,
  onDeleteSheet,
}: SavedSheetsPanelProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentCount === 0) return;
    const trimmed = name.trim() || defaultTitle.trim() || 'Untitled sheet';
    onSaveCurrent(trimmed);
    setName('');
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-2.5 pb-4 border-b border-border">
        <label
          htmlFor="save-sheet-name"
          className="text-xs font-medium text-muted-foreground block"
        >
          Save current sheet locally
        </label>
        <div className="flex items-center gap-2">
          <input
            id="save-sheet-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={defaultTitle || 'e.g. Week 1 Homework'}
            className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-border bg-panel text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition-colors"
          />
          <button
            type="submit"
            disabled={currentCount === 0}
            className="h-9 px-3.5 rounded-lg bg-foreground text-background text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save</span>
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Saves your {currentCount} selected kanji and grid settings in this browser.
        </p>
      </form>

      {/* User-saved presets */}
      <section className="space-y-2 pb-4 border-b border-border">
        <h3 className="text-xs font-medium text-muted-foreground">Saved</h3>
        {savedSheets.length === 0 ? (
          <p className="py-3 text-xs text-muted-foreground">
            No saved presets yet. Save any kanji selection to reuse or print it again later.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {savedSheets.map((preset) => (
              <li
                key={preset.id}
                className="py-3 first:pt-1 last:pb-0 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-medium text-foreground truncate">
                    {preset.name}
                  </div>
                  <div className="text-xs text-muted-foreground truncate font-kanji">
                    {preset.kanji.slice(0, 10).join(' ')}
                    {preset.kanji.length > 10 ? ' …' : ''}
                  </div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {preset.kanji.length} kanji · {preset.options.paperSize.toUpperCase()} ·{' '}
                    {new Date(preset.savedAt).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onLoadSheet(preset)}
                    className="h-8 px-2.5 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Load</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSheet(preset.id)}
                    aria-label={`Delete ${preset.name}`}
                    className="h-8 w-8 rounded-md text-muted-foreground hover:text-[#A92F25] hover:bg-muted inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Built-in starter presets */}
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground">Built-in</h3>
        <ul className="divide-y divide-border">
          {QUICK_KANJI_SETS.map((preset) => (
            <li
              key={preset.id}
              className="py-3 first:pt-1 last:pb-0 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-sm font-medium text-foreground truncate">
                  {preset.label}
                </div>
                <div className="text-xs text-muted-foreground truncate font-kanji">
                  {preset.chars.join(' ')}
                </div>
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {preset.chars.length} kanji
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLoadPresetChars(preset.chars)}
                className="h-8 px-2.5 mt-0.5 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Load</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
