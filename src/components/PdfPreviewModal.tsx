import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Loader2, Maximize2 } from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import {
  generatePracticeSheetPdf,
  loadPracticeSheetPdfRuntime,
} from '@/utils/generatePracticeSheetPdf';

type PdfRuntime = Awaited<ReturnType<typeof loadPracticeSheetPdfRuntime>>;

interface PdfPreviewModalProps {
  open: boolean;
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  label?: string;
  onClose: () => void;
  onSwitchToInspect: () => void;
}

export function PdfPreviewModal({
  open,
  entries,
  options,
  strokesByChar,
  label,
  onClose,
  onSwitchToInspect,
}: PdfPreviewModalProps) {
  const [runtime, setRuntime] = useState<PdfRuntime | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  const needsKleeFallback = entries.some(
    (entry) => !(strokesByChar[entry.character]?.paths.length ?? 0)
  );

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || entries.length === 0) return;

    let cancelled = false;

    void loadPracticeSheetPdfRuntime(needsKleeFallback)
      .then((loaded) => {
        if (cancelled) return;
        setError(null);
        setRuntime(loaded);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Could not load the PDF viewer. You can inspect or print the sheet directly.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, entries.length, needsKleeFallback, retryToken]);

  if (!open) return null;

  const PdfViewer = runtime?.PDFViewer;
  const PdfDocument = runtime?.PracticeSheetPdfDocument;

  const handleDownload = async () => {
    if (entries.length === 0 || isDownloading) return;
    setIsDownloading(true);
    try {
      await generatePracticeSheetPdf({ entries, options, strokesByChar });
    } catch {
      setError('Could not export the PDF file. Please try printing instead.');
    } finally {
      setIsDownloading(false);
    }
  };

  const docKey = `${entries.map((e) => e.character).join('')}-${options.paperSize}-${options.gridStyle}-${options.rowsPerKanji}-${options.boxesPerRow}-${options.traceGuide}-${options.showStrokeOrder}-${options.showReadings}-${options.showExampleWord}-${options.showNameDate}-${options.title}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PDF practice sheet preview"
      className="fixed inset-0 z-50 flex flex-col bg-background print:hidden"
    >
      <header className="h-14 shrink-0 border-b border-border bg-panel px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-2.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>

          <div className="h-4 w-px bg-border shrink-0" aria-hidden="true" />

          <h2 className="text-sm font-medium text-foreground truncate">
            {label || options.title.trim() || 'Practice Sheet PDF Preview'}
          </h2>
          <span className="hidden sm:inline text-xs text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
            · {entries.length} {entries.length === 1 ? 'kanji' : 'kanji'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSwitchToInspect}
            className="h-8 px-3 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>HTML View</span>
          </button>

          <button
            type="button"
            disabled={isDownloading || entries.length === 0}
            onClick={() => {
              void handleDownload();
            }}
            className="h-8 px-3.5 rounded-md bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isDownloading ? 'Exporting…' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0 bg-canvas flex flex-col">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-sm text-muted-foreground max-w-sm">{error}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRuntime(null);
                  setRetryToken((t) => t + 1);
                }}
                className="h-9 px-4 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground cursor-pointer"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={onSwitchToInspect}
                className="h-9 px-4 rounded-md bg-foreground text-background text-xs font-medium cursor-pointer"
              >
                Open HTML Preview
              </button>
            </div>
          </div>
        ) : !runtime || !PdfViewer || !PdfDocument ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <Loader2
              className="w-6 h-6 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              Generating PDF preview…
            </p>
          </div>
        ) : (
          <PdfViewer
            key={docKey}
            width="100%"
            height="100%"
            showToolbar
            className="w-full h-full border-0"
          >
            <PdfDocument
              entries={entries}
              options={options}
              strokesByChar={strokesByChar}
              kleeFallbackLoaded={runtime.kleeFallbackLoaded}
            />
          </PdfViewer>
        )}
      </main>
    </div>
  );
}
