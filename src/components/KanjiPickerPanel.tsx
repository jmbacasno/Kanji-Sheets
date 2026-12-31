import { useMemo, useState } from 'react';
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
import { QUICK_KANJI_SETS } from '@/data/presets';
import { cn } from '@/utils/cn';

type LevelFilter = 'all' | JlptLevel;
type GradeFilter = 'all' | '1' | '2' | '3' | '4' | '5' | '6' | '8' | '9';

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'N5', label: 'N5' },
  { value: 'N4', label: 'N4' },
  { value: 'N3', label: 'N3' },
  { value: 'N2', label: 'N2' },
  { value: 'N1', label: 'N1' },
];

const GRADE_OPTIONS: { value: GradeFilter; label: string }[] = [
  { value: 'all', label: 'All grades' },
  { value: '1', label: 'Grade 1' },
  { value: '2', label: 'Grade 2' },
  { value: '3', label: 'Grade 3' },
  { value: '4', label: 'Grade 4' },
  { value: '5', label: 'Grade 5' },
  { value: '6', label: 'Grade 6' },
  { value: '8', label: 'Secondary' },
  { value: '9', label: 'Jinmeiyō' },
];

const INITIAL_VISIBLE_COUNT = 80;
const LOAD_MORE_STEP = 80;

interface KanjiPickerPanelProps {
  kanjiList: KanjiEntry[];
  selectedChars: string[];
  onToggleChar: (character: string) => void;
  onAddChars: (characters: string[]) => void;
  onReplaceChars: (characters: string[]) => void;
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
  onReplaceChars,
  onRemoveChar,
  onMoveChar,
  onReorderChar,
  onClearAll,
}: KanjiPickerPanelProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('N5');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const selectedSet = useMemo(() => new Set(selectedChars), [selectedChars]);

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
      if (gradeFilter !== 'all' && String(entry.grade) !== gradeFilter) {
        return false;
      }
      if (!q) return true;
      if (q.includes(entry.character)) return true;
      if (entry.meanings.some((m) => m.toLowerCase().includes(q))) return true;
      if (entry.onyomi.some((r) => r.toLowerCase().includes(q))) return true;
      if (entry.kunyomi.some((r) => r.toLowerCase().includes(q))) return true;
      return false;
    });
  }, [kanjiList, levelFilter, gradeFilter, query]);

  const visibleList = filteredList.slice(0, visibleCount);
  const hasMore = filteredList.length > visibleCount;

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
            <span className="tabular-nums">{selectedChars.length} kanji</span>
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
            Select kanji below or choose a starter set to begin.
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

        {/* Quick presets */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-muted-foreground mr-1">Sets:</span>
          {QUICK_KANJI_SETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onReplaceChars(preset.chars)}
              className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline underline-offset-4 decoration-border hover:decoration-foreground transition-colors px-1 py-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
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
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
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
              onClick={() => {
                setQuery('');
                setVisibleCount(INITIAL_VISIBLE_COUNT);
              }}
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
                onClick={() => {
                  setLevelFilter(opt.value);
                  setVisibleCount(INITIAL_VISIBLE_COUNT);
                }}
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

          <select
            value={gradeFilter}
            aria-label="Filter by school grade"
            onChange={(e) => {
              setGradeFilter(e.target.value as GradeFilter);
              setVisibleCount(INITIAL_VISIBLE_COUNT);
            }}
            className="h-7 rounded-md border border-border bg-panel px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring/30 cursor-pointer"
          >
            {GRADE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>
            {filteredList.length} matching {filteredList.length === 1 ? 'kanji' : 'kanji'}
          </span>
          {filteredList.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onAddChars(filteredList.slice(0, 20).map((k) => k.character))
              }
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              Add top {Math.min(20, filteredList.length)}
            </button>
          )}
        </div>
      </div>

      {/* Kanji Grid */}
      {filteredList.length === 0 ? (
        <div className="py-10 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          No kanji matched your search and filters.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-5 gap-1.5">
            {visibleList.map((entry) => {
              const isSelected = selectedSet.has(entry.character);
              return (
                <button
                  key={entry.character}
                  type="button"
                  onClick={() => onToggleChar(entry.character)}
                  aria-pressed={isSelected}
                  title={`${entry.character} · ${entry.meanings.slice(0, 3).join(', ')} · ${entry.strokeCount} strokes`}
                  className={cn(
                    'relative flex flex-col items-center justify-center rounded-lg border px-1 py-2 transition-colors cursor-pointer min-h-[64px]',
                    isSelected
                      ? 'border-[#A92F25] bg-[#A92F25] text-white'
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
            })}
          </div>

          {hasMore && (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Showing {visibleList.length} of {filteredList.length}
              </span>
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + LOAD_MORE_STEP)}
                className="px-3 py-1.5 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Show more
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
