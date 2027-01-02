import { memo, useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import {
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
        'flex flex-col items-center justify-center rounded-lg border px-1 py-2 transition-colors cursor-pointer min-h-[64px] [content-visibility:auto] [contain-intrinsic-size:auto_64px]',
        isSelected
          ? 'border-primary bg-primary text-on-primary'
          : isAtLimit
            ? 'border-outline bg-surface-low text-on-surface opacity-45'
            : 'border-outline bg-surface-low text-on-surface hover:border-outline-strong hover:bg-surface-high/70'
      )}
    >
      <span className="font-kanji text-2xl font-normal leading-none">
        {entry.character}
      </span>
      <span
        className={cn(
          'text-[10px] mt-1.5 truncate max-w-full leading-tight px-0.5',
          isSelected ? 'text-on-primary/90' : 'text-on-surface-subtle'
        )}
      >
        {entry.meanings[0] ?? ''}
      </span>
    </button>
  );
});

interface OrderChipProps {
  character: string;
  meaning: string;
  index: number;
  isDragOver: boolean;
  onDragStart: (index: number) => void;
  onDragOver: (index: number) => void;
  onDragLeave: (index: number) => void;
  onDrop: (index: number) => void;
  onDragEnd: () => void;
  onRemove: (character: string) => void;
}

const OrderChip = memo(function OrderChip({
  character,
  meaning,
  index,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onRemove,
}: OrderChipProps) {
  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => {
        e.preventDefault();
        onDragOver(index);
      }}
      onDragLeave={() => onDragLeave(index)}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(index);
      }}
      onDragEnd={onDragEnd}
      title={`${character} — ${meaning} (drag to reorder)`}
      className={cn(
        'inline-flex items-center gap-0.5 h-8 pl-2 pr-1 rounded-md border bg-surface-high/70 overflow-hidden transition-colors cursor-grab active:cursor-grabbing',
        isDragOver ? 'border-primary bg-primary-container' : 'border-outline'
      )}
    >
      <span className="font-kanji text-base font-medium text-on-surface leading-none select-none">
        {character}
      </span>
      <button
        type="button"
        onClick={() => onRemove(character)}
        aria-label={`Remove ${character}`}
        className="p-0.5 rounded text-on-surface-subtle hover:text-danger transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
});

interface KanjiPickerPanelProps {
  kanjiList: KanjiEntry[];
  selectedChars: string[];
  onToggleChar: (character: string) => void;
  onAddChars: (characters: string[]) => void;
  onRemoveChar: (character: string) => void;
  onReorderChar: (fromIndex: number, toIndex: number) => void;
  onClearAll: () => void;
}

export function KanjiPickerPanel({
  kanjiList,
  selectedChars,
  onToggleChar,
  onAddChars,
  onRemoveChar,
  onReorderChar,
  onClearAll,
}: KanjiPickerPanelProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('N5');
  const dragIndexRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleChipDragStart = useCallback((idx: number) => {
    dragIndexRef.current = idx;
  }, []);

  const handleChipDragOver = useCallback((idx: number) => {
    setDragOverIndex((prev) => (prev === idx ? prev : idx));
  }, []);

  const handleChipDragLeave = useCallback((idx: number) => {
    setDragOverIndex((prev) => (prev === idx ? null : prev));
  }, []);

  const handleChipDrop = useCallback(
    (idx: number) => {
      const from = dragIndexRef.current;
      if (from !== null && from !== idx) {
        onReorderChar(from, idx);
      }
      dragIndexRef.current = null;
      setDragOverIndex(null);
    },
    [onReorderChar]
  );

  const handleChipDragEnd = useCallback(() => {
    dragIndexRef.current = null;
    setDragOverIndex(null);
  }, []);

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

  const deferredQuery = useDeferredValue(query);
  const deferredLevelFilter = useDeferredValue(levelFilter);

  const filteredList = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();

    return kanjiList.filter((entry) => {
      if (deferredLevelFilter !== 'all' && entry.jlptLevel !== deferredLevelFilter) {
        return false;
      }
      if (!q) return true;
      if (q.includes(entry.character)) return true;
      if (entry.meanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (entry.onyomi.some((r) => r.toLowerCase().includes(q))) return true;
      if (entry.kunyomi.some((r) => r.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [kanjiList, deferredLevelFilter, deferredQuery]);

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
      <section className="space-y-2 pb-4 border-b border-outline">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-on-surface-subtle">
            <span className="font-medium text-on-surface">Sheet order</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {selectedChars.length} / {MAX_KANJI_PER_SHEET} kanji
            </span>
          </div>
          {selectedChars.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 text-xs text-on-surface-subtle hover:text-danger transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {selectedEntries.length === 0 ? (
          <div className="rounded-lg border border-dashed border-outline px-3 py-3 text-xs text-on-surface-subtle text-center">
            Select kanji below or load a set from Presets.
          </div>
        ) : (
          <div className="max-h-36 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
            {selectedEntries.map((entry, idx) => (
              <OrderChip
                key={`sel-${entry.character}`}
                character={entry.character}
                meaning={entry.meanings[0] ?? ''}
                index={idx}
                isDragOver={dragOverIndex === idx}
                onDragStart={handleChipDragStart}
                onDragOver={handleChipDragOver}
                onDragLeave={handleChipDragLeave}
                onDrop={handleChipDrop}
                onDragEnd={handleChipDragEnd}
                onRemove={onRemoveChar}
              />
            ))}
          </div>
        )}

      </section>

      {/* Search & Paste */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-on-surface-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
            className="w-full h-10 pl-9 pr-9 rounded-lg border border-outline bg-surface-low text-sm text-on-surface placeholder:text-on-surface-subtle/80 focus:outline-none focus:ring-2 focus:ring-ring/45 focus:border-outline-strong transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-on-surface-subtle hover:text-on-surface cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {pastedKanjiMatches.length > 0 && (
          <button
            type="button"
            onClick={handleAddPastedMatches}
            className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary/35 bg-primary-container hover:bg-primary/15 text-xs font-medium text-on-primary-container transition-colors cursor-pointer"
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
            className="flex items-center gap-0.5 p-0.5 bg-surface-high rounded-lg"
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
                    ? 'bg-surface-low text-on-surface shadow-xs'
                    : 'text-on-surface-subtle hover:text-on-surface'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-on-surface-subtle tabular-nums whitespace-nowrap">
            {filteredList.length} kanji found
          </span>
        </div>
      </div>

      {/* Kanji Grid */}
      {filteredList.length === 0 ? (
        <div className="py-10 text-center text-xs text-on-surface-subtle border border-dashed border-outline rounded-lg">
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
