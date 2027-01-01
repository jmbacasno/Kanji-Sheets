import { memo, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { JlptLevel, KanjiEntry } from '@/types/kanji';
import { MAX_KANJI_PER_SHEET } from '@/types/sheet';
import { cn } from '@/utils/cn';

type LevelFilter = 'all' | JlptLevel;

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'N5', label: 'N5' },
  { value: 'N4', label: 'N4' },
  { value: 'N3', label: 'N3' },
  { value: 'N2', label: 'N2' },
  { value: 'N1', label: 'N1' },
];

interface KanjiTileProps {
  entry: KanjiEntry;
  isSelected: boolean;
  isAtLimit: boolean;
  onToggle: (character: string) => void;
}

const KanjiTile = memo(function KanjiTile({
  entry,
  isSelected,
  isAtLimit,
  onToggle,
}: KanjiTileProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(entry.character)}
      aria-pressed={isSelected}
      title={`${entry.character} · ${entry.meanings.slice(0, 3).join(', ')} · ${entry.strokeCount} strokes`}
      className={cn(
        'relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 transition-colors cursor-pointer min-h-[64px] [content-visibility:auto] [contain-intrinsic-size:auto_64px]',
        isSelected
          ? 'border-[#A92F25] bg-[#A92F25] text-white'
          : isAtLimit
            ? 'border-border bg-panel text-foreground opacity-45'
            : 'border-border bg-panel text-foreground hover:border-foreground/40 hover:bg-muted/50'
      )}
    >
      {isSelected && (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 text-white"
        >
          <Check className="w-3 h-3" strokeWidth={3} />
        </span>
      )}
      <span className="font-kanji text-2xl font-normal leading-none">
        {entry.character}
      </span>
      <span
        className={cn(
          'text-[10px] mt-1.5 truncate max-w-full leading-tight px-0.5',
          isSelected ? 'text-white/90' : 'text-muted-foreground'
        )}
      >
        {entry.meanings[0] ?? ''}
      </span>
    </button>
  );
});

interface KanjiPickerPanelProps {
  kanjiList: KanjiEntry[];
  selectedChars: string[];
  onToggleChar: (character: string) => void;
  onAddChars: (characters: string[]) => void;
  onRemoveChar: (character: string) => void;
  onMoveChar: (index: number, direction: -1 | 1) => void;
  onReorderChar: (fromIndex: number, toIndex: number) => void;
  onClearAll: () => void;
}

export function KanjiPickerPanel({
  kanjiList,
  selectedChars,
  onToggleChar,
  onAddChars,
  onRemoveChar,
  onMoveChar,
  onReorderChar,
  onClearAll,
}: KanjiPickerPanelProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('N5');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const selectedSet = useMemo(() => new Set(selectedChars), [selectedChars]);
  const isAtLimit = selectedChars.length >= MAX_KANJI_PER_SHEET;

  const kanjiByChar = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      map.set(entry.character, entry);
    }
    return map;
  }, [kanjiList]);

  const pastedKanjiMatches = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const seen = new Set<string>();
    const matches: string[] = [];
    for (const ch of Array.from(trimmed)) {
      if (kanjiByChar.has(ch) && !seen.has(ch)) {
        seen.add(ch);
        matches.push(ch);
      }
    }
    return matches;
  }, [query, kanjiByChar]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();

    return kanjiList.filter((entry) => {
      if (levelFilter !== 'all' && entry.jlptLevel !== levelFilter) {
        return false;
      }
      if (!q) return true;
      if (q.includes(entry.character)) return true;
      if (entry.meanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (entry.onyomi.some((r) => r.toLowerCase().includes(q))) return true;
      if (entry.kunyomi.some((r) => r.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [kanjiList, levelFilter, query]);

  const selectedEntries = useMemo(
    () =>
      selectedChars
        .map((ch) => kanjiByChar.get(ch))
        .filter((k): k is KanjiEntry => Boolean(k)),
    [selectedChars, kanjiByChar]
  );

  const handleAddPastedMatches = () => {
    if (pastedKanjiMatches.length === 0) return;
    onAddChars(pastedKanjiMatches);
    setQuery('');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Selected Order Tray */}
      <section className="space-y-2 pb-4 border-b border-border">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Sheet order</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {selectedChars.length} / {MAX_KANJI_PER_SHEET} kanji
            </span>
          </div>
          {selectedChars.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[#A92F25] dark:hover:text-[#E56A5E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {selectedEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground text-center">
            Select kanji below or load a set from Presets.
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selectedEntries.map((entry, idx) => (
              <div
                key={`sel-${entry.character}`}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverIndex !== idx) setDragOverIndex(idx);
                }}
                onDragLeave={() => {
                  if (dragOverIndex === idx) setDragOverIndex(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    onReorderChar(dragIndex, idx);
                  }
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                title={`${entry.character} — ${entry.meanings[0] ?? ''} (drag to reorder)`}
                className={cn(
                  'inline-flex items-center rounded-md border bg-muted/60 overflow-hidden transition-colors cursor-grab active:cursor-grabbing',
                  dragOverIndex === idx
                    ? 'border-[#A92F25] bg-[#A92F25]/10'
                    : 'border-border'
                )}
              >
                <button
                  type="button"
                  onClick={() => onMoveChar(idx, -1)}
                  disabled={idx === 0}
                  aria-label={`Move ${entry.character} earlier`}
                  className="px-1 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <span className="font-kanji text-base font-medium text-foreground px-0.5 leading-none select-none">
                  {entry.character}
                </span>
                <button
                  type="button"
                  onClick={() => onMoveChar(idx, 1)}
                  disabled={idx === selectedEntries.length - 1}
                  aria-label={`Move ${entry.character} later`}
                  className="px-1 py-1.5 text-muted-foreground hover:text-foreground disabled:opacity-25 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveChar(entry.character)}
                  aria-label={`Remove ${entry.character}`}
                  className="pr-1.5 pl-0.5 py-1.5 text-muted-foreground hover:text-[#A92F25] dark:hover:text-[#E56A5E] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

      </section>

      {/* Search & Paste */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pastedKanjiMatches.length > 0) {
                e.preventDefault();
                handleAddPastedMatches();
              }
            }}
            placeholder="Search meaning, reading, or paste 日本語..."
            aria-label="Search or paste kanji"
            className="w-full h-10 pl-9 pr-9 rounded-lg border border-border bg-panel text-sm text-foreground placeholder:text-muted-foreground/80 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {pastedKanjiMatches.length > 0 && (
          <button
            type="button"
            onClick={handleAddPastedMatches}
            className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#A92F25]/35 bg-[#A92F25]/5 hover:bg-[#A92F25]/10 text-xs font-medium text-[#A92F25] dark:text-[#E56A5E] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Add {pastedKanjiMatches.length} matched kanji (
              {pastedKanjiMatches.slice(0, 8).join('')}
              {pastedKanjiMatches.length > 8 ? '…' : ''})
            </span>
          </button>
        )}

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Filter by JLPT level"
            className="flex items-center gap-0.5 p-0.5 bg-muted rounded-lg"
          >
            {LEVEL_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={levelFilter === opt.value}
                onClick={() => setLevelFilter(opt.value)}
                className={cn(
                  'px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                  levelFilter === opt.value
                    ? 'bg-panel text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
            {filteredList.length} kanji found
          </span>
        </div>
      </div>

      {/* Kanji Grid */}
      {filteredList.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          No kanji matched your search and filters.
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-1.5">
          {filteredList.map((entry) => (
            <KanjiTile
              key={entry.character}
              entry={entry}
              isSelected={selectedSet.has(entry.character)}
              isAtLimit={isAtLimit}
              onToggle={onToggleChar}
            />
          ))}
        </div>
      )}
    </div>
  );
}
