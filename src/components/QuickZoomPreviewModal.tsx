import { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';

interface QuickZoomPreviewModalProps {
  open: boolean;
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  pageIndex: number;
  totalPages: number;
  onChangePage: (next: number) => void;
  onClose: () => void;
  onOpenPdfPreview: () => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
}

export function QuickZoomPreviewModal({
  open,
  entries,
  options,
  strokesByChar,
  pageIndex,
  totalPages,
  onChangePage,
  onClose,
  onOpenPdfPreview,
  onPrint,
  onDownloadPdf,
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
      className="fixed inset-0 z-50 flex flex-col bg-black/75 backdrop-blur-xs print:hidden"
    >
      <header className="h-14 shrink-0 bg-panel border-b border-border px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-heading text-base font-bold text-foreground truncate">
            {options.title.trim() || 'Kanji Practice Sheet'}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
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
                className="h-8 w-8 rounded-md border border-border inline-flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-35 cursor-pointer disabled:cursor-default"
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
                className="h-8 w-8 rounded-md border border-border inline-flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenPdfPreview}
            className="h-8 px-3 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open PDF Viewer</span>
          </button>

          <button
            type="button"
            onClick={onPrint}
            className="h-8 px-3 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 hidden sm:inline-flex"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            className="h-8 px-3 rounded-md bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div
        className="flex-1 min-h-0 overflow-y-auto px-4 py-8 flex justify-center"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-[820px]">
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
