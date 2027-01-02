import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Printer, X } from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';
import { cn } from '@/utils/cn';

interface QuickZoomPreviewModalProps {
  open: boolean;
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  pageIndex: number;
  totalPages: number;
  label?: string;
  /** When true, printing while this modal is open prints this sheet instead of the background desk. */
  printableFocus?: boolean;
  onChangePage: (next: number) => void;
  onClose: () => void;
  onPrint: () => void;
}

export function QuickZoomPreviewModal({
  open,
  entries,
  options,
  strokesByChar,
  pageIndex,
  totalPages,
  label,
  printableFocus = false,
  onChangePage,
  onClose,
  onPrint,
}: QuickZoomPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && pageIndex > 0) onChangePage(pageIndex - 1);
      if (e.key === 'ArrowRight' && pageIndex < totalPages - 1) {
        onChangePage(pageIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, pageIndex, totalPages, onChangePage, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Practice sheet enlarged preview"
      className={cn(
        'fixed inset-0 z-50 flex flex-col bg-black/75 backdrop-blur-xs',
        printableFocus
          ? 'print:static print:inset-auto print:block print:bg-white print:backdrop-blur-none'
          : 'print:hidden'
      )}
    >
      <header className="print:hidden h-14 shrink-0 bg-surface-low border-b border-outline px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-heading text-base font-bold text-on-surface truncate">
            {label || options.title.trim() || 'Kanji Practice Sheet'}
          </span>
          <span className="text-xs text-on-surface-subtle tabular-nums whitespace-nowrap shrink-0">
            Page {pageIndex + 1} of {totalPages}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {totalPages > 1 && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={pageIndex <= 0}
                onClick={() => onChangePage(Math.max(0, pageIndex - 1))}
                className="h-8 w-8 rounded-md border border-outline inline-flex items-center justify-center text-on-surface hover:bg-surface-high disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={pageIndex >= totalPages - 1}
                onClick={() =>
                  onChangePage(Math.min(totalPages - 1, pageIndex + 1))
                }
                className="h-8 w-8 rounded-md border border-outline inline-flex items-center justify-center text-on-surface hover:bg-surface-high disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onPrint}
            className="h-8 px-3.5 rounded-md bg-primary hover:bg-primary/90 text-on-primary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="h-8 w-8 rounded-md text-on-surface-subtle hover:text-on-surface hover:bg-surface-high inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div
        className="flex-1 min-h-0 overflow-y-auto px-4 py-8 flex justify-center print:block print:overflow-visible print:p-0"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-[820px] print:max-w-none print:w-full">
          <PrintablePracticeSheet
            entries={entries}
            options={options}
            strokesByChar={strokesByChar}
            activePageIndex={pageIndex}
            printRootId="quick-zoom-preview-root"
          />
        </div>
      </div>
    </div>
  );
}
