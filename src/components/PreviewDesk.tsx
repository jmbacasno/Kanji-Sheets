import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { ChevronLeft, ChevronRight, FileText, Printer } from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';

interface PreviewDeskProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  pageCount: number;
  resetPageTick: number;
  onSheetContextMenu: (
    e: MouseEvent<HTMLElement>,
    pageIndex: number,
    entry?: KanjiEntry
  ) => void;
  onPrint: () => void;
  onLoadStarter: () => void;
}

export const PreviewDesk = memo(function PreviewDesk({
  entries,
  options,
  strokesByChar,
  pageCount,
  resetPageTick,
  onSheetContextMenu,
  onPrint,
  onLoadStarter,
}: PreviewDeskProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const syncRafRef = useRef(0);

  const [currentPage, setCurrentPage] = useState(0);
  const [draftPageInput, setDraftPageInput] = useState<string | null>(null);

  useEffect(() => {
    setCurrentPage(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [resetPageTick]);

  useEffect(() => {
    return () => {
      if (syncRafRef.current) {
        window.cancelAnimationFrame(syncRafRef.current);
      }
    };
  }, []);

  const safePageIndex =
    pageCount === 0 ? 0 : Math.min(currentPage, pageCount - 1);

  const handleScroll = useCallback(() => {
    if (syncRafRef.current) return;
    syncRafRef.current = window.requestAnimationFrame(() => {
      syncRafRef.current = 0;
      const scrollEl = scrollRef.current;
      if (!scrollEl) return;

      const frames = scrollEl.querySelectorAll<HTMLElement>(
        '[data-sheet-page-index]'
      );
      if (frames.length <= 1) return;

      const targetLine = scrollEl.getBoundingClientRect().top + 32;
      let closestIndex = 0;
      let closestDistance = Number.POSITIVE_INFINITY;

      frames.forEach((frame) => {
        const rect = frame.getBoundingClientRect();
        const idx = Number(frame.dataset.sheetPageIndex ?? '0');
        const distance = Math.abs(rect.top - targetLine);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = idx;
        }
      });

      setCurrentPage((prev) => (prev === closestIndex ? prev : closestIndex));
    });
  }, []);

  const handleJumpToPage = useCallback(
    (pageIndex: number) => {
      if (pageCount === 0) return;
      const clamped = Math.max(0, Math.min(pageIndex, pageCount - 1));
      setCurrentPage(clamped);

      const scrollEl = scrollRef.current;
      const target = scrollEl?.querySelector<HTMLElement>(
        `[data-sheet-page-index="${clamped}"]`
      );
      if (!scrollEl || !target) return;

      const containerRect = scrollEl.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const nextTop =
        scrollEl.scrollTop + (targetRect.top - containerRect.top) - 32;
      scrollEl.scrollTo({ top: Math.max(0, nextTop), behavior: 'auto' });
    },
    [pageCount]
  );

  if (entries.length === 0) {
    return (
      <main className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-surface print:block print:min-h-0 print:overflow-visible print:bg-white">
        <div className="print:hidden flex-1 min-h-0 p-5 sm:p-8 lg:p-10 flex items-center justify-center">
          <div className="max-w-sm w-full rounded-xl border border-dashed border-outline bg-surface-low px-6 py-12 text-center space-y-4">
            <div className="mx-auto w-11 h-11 rounded-lg bg-surface-high flex items-center justify-center text-on-surface-subtle">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-on-surface">
                No kanji selected
              </h2>
              <p className="text-xs text-on-surface-subtle leading-relaxed">
                Pick kanji from the side panel to build your printable practice sheet. Right-click the preview anytime to focus on a kanji or print.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadStarter}
              className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-on-primary text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Load starter set (5)
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-surface overflow-hidden print:block print:min-h-0 print:overflow-visible print:bg-white">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain px-5 sm:px-8 lg:px-10 pt-8 pb-24 print:overflow-visible print:p-0"
      >
        <div className="mx-auto w-full flex flex-col items-center">
          <PrintablePracticeSheet
            entries={entries}
            options={options}
            strokesByChar={strokesByChar}
            showAllPages
            onSheetContextMenu={onSheetContextMenu}
          />
        </div>
      </div>

      {/* Floating Bottom-Center Controls */}
      <div
        role="toolbar"
        aria-label="Sheet preview controls"
        className="print:hidden absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-1.5rem)] rounded-full border border-outline bg-surface-low/95 backdrop-blur-sm shadow-[0_10px_30px_-8px_rgba(0,0,0,0.2),0_4px_12px_-4px_rgba(0,0,0,0.1)] px-2 py-1.5 flex items-center gap-1"
      >
        {/* Page navigation: < [input] of [total] > */}
        <div className="flex items-center gap-1" aria-label="Page navigation">
          <button
            type="button"
            aria-label="Previous page"
            title="Previous page"
            disabled={safePageIndex <= 0}
            onClick={() => handleJumpToPage(safePageIndex - 1)}
            className="h-8 w-7 rounded-full hover:bg-surface-high inline-flex items-center justify-center text-on-surface disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5 text-xs text-on-surface-subtle whitespace-nowrap">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              aria-label="Current page number"
              disabled={pageCount <= 1}
              value={draftPageInput ?? String(safePageIndex + 1)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setDraftPageInput(digits);
              }}
              onBlur={() => {
                if (draftPageInput !== null && draftPageInput !== '') {
                  const parsed = Number.parseInt(draftPageInput, 10);
                  if (!Number.isNaN(parsed)) {
                    handleJumpToPage(parsed - 1);
                  }
                }
                setDraftPageInput(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const parsed = Number.parseInt(
                    draftPageInput ?? String(safePageIndex + 1),
                    10
                  );
                  if (!Number.isNaN(parsed)) {
                    handleJumpToPage(parsed - 1);
                  }
                  setDraftPageInput(null);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setDraftPageInput(null);
                  e.currentTarget.blur();
                }
              }}
              className="h-7 w-9 rounded-md border border-outline bg-surface text-center text-xs font-medium tabular-nums text-on-surface focus:outline-none focus:ring-2 focus:ring-ring/45 disabled:opacity-70"
            />
            <span>of</span>
            <span className="tabular-nums font-medium text-on-surface">
              {pageCount}
            </span>
          </div>

          <button
            type="button"
            aria-label="Next page"
            title="Next page"
            disabled={safePageIndex >= pageCount - 1}
            onClick={() => handleJumpToPage(safePageIndex + 1)}
            className="h-8 w-7 rounded-full hover:bg-surface-high inline-flex items-center justify-center text-on-surface disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <span className="h-5 w-px bg-outline mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          aria-label="Print sheet"
          title="Print sheet"
          onClick={onPrint}
          className="h-8 w-8 rounded-full bg-primary hover:bg-primary/90 active:scale-[0.96] text-on-primary inline-flex items-center justify-center transition-all cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
});
