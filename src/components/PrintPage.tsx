import { useEffect, useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import { PAPER_DIMENSIONS } from '@/types/sheet';
import { loadKanjiDataset, loadKanjiStrokes } from '@/data/kanjiDataset';
import { paginatePracticeSheet } from '@/utils/paginatePracticeSheet';
import { mmToPx } from '@/utils/practiceSheetBlueprint';
import type { PrintPayload } from '@/utils/printUrl';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';

const FONTS_WAIT_TIMEOUT_MS = 2000;

interface PrintPageProps {
  payload: PrintPayload;
}

export function PrintPage({ payload }: PrintPageProps) {
  const { chars, options } = payload;
  const paperDim = PAPER_DIMENSIONS[options.paperSize];
  const pageWidthPx = mmToPx(paperDim.widthMm);

  const [kanjiList, setKanjiList] = useState<KanjiEntry[]>([]);
  const [strokesByChar, setStrokesByChar] = useState<
    Record<string, KanjiStrokeData>
  >({});
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [screenScale, setScreenScale] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const available = Math.max(240, window.innerWidth - 32);
    return Math.min(1, available / pageWidthPx);
  });

  // Switch document to light scrollable print mode (no app shell, no zoom wrapper)
  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('dark');
    html.classList.add('print-mode');
    document.title = options.title.trim() || 'Kanji Practice Sheet';

    return () => {
      html.classList.remove('print-mode');
    };
  }, [options.title]);

  // Fit sheets to phone width on screen without using ResizeObserver during print
  useEffect(() => {
    const printMedia = window.matchMedia('print');
    const handleResize = () => {
      if (printMedia.matches) return;
      const available = Math.max(240, window.innerWidth - 32);
      setScreenScale(Math.min(1, available / pageWidthPx));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [pageWidthPx]);

  useEffect(() => {
    let cancelled = false;

    const kanjiPromise = loadKanjiDataset();
    const strokesPromise = loadKanjiStrokes().catch(
      () => ({} as Record<string, KanjiStrokeData>)
    );

    void Promise.all([kanjiPromise, strokesPromise])
      .then(([list, strokes]) => {
        if (cancelled) return;
        setKanjiList(list);
        setStrokesByChar(strokes);
        setAssetsLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError('Could not load kanji data. Please close this tab and try again.');
        setAssetsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Wait for fonts + two animation frames before enabling the Print button
  useEffect(() => {
    if (!assetsLoaded || loadError) return;
    let cancelled = false;

    const fontsReady =
      document.fonts && 'ready' in document.fonts
        ? document.fonts.ready.then(() => undefined).catch(() => undefined)
        : Promise.resolve();

    let timeoutId: number | null = null;
    const settled = new Promise<void>((resolve) => {
      timeoutId = window.setTimeout(resolve, FONTS_WAIT_TIMEOUT_MS);
      void fontsReady.finally(() => {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }
        resolve();
      });
    });

    void settled.then(() => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (cancelled) return;
        window.requestAnimationFrame(() => {
          if (!cancelled) setReady(true);
        });
      });
    });

    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [assetsLoaded, loadError]);

  const entries = useMemo(() => {
    if (kanjiList.length === 0) return [];
    const map = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      map.set(entry.character, entry);
    }
    return chars
      .map((ch) => map.get(ch))
      .filter((k): k is KanjiEntry => Boolean(k));
  }, [kanjiList, chars]);

  const pageCount = useMemo(
    () => paginatePracticeSheet(entries, options).length,
    [entries, options]
  );

  const handleClose = () => {
    window.close();
  };

  return (
    <div className="min-h-screen bg-[#ECEAE4] text-[#1D1C1A] print:min-h-0 print:bg-white">
      <style>{`@media print { @page { size: ${paperDim.cssSize}; margin: 0; } }`}</style>

      <header className="print:hidden sticky top-0 z-20 min-h-[3.5rem] pt-[env(safe-area-inset-top)] border-b border-[#E2DFD7] bg-white px-4 py-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-sm sm:text-base font-bold text-[#1D1C1A] truncate">
            {options.title.trim() || 'Kanji Practice Sheet'}
          </h1>
          <p className="text-xs text-[#66615A] tabular-nums truncate">
            {assetsLoaded
              ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'} · ${paperDim.label}`
              : 'Loading kanji…'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!ready || entries.length === 0}
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-lg bg-[#A92F25] hover:bg-[#8E261E] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{ready ? 'Print / Save PDF' : 'Preparing…'}</span>
          </button>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close print tab"
            title="Close tab"
            className="h-9 w-9 rounded-lg hover:bg-[#F2F0EB] text-[#66615A] hover:text-[#1D1C1A] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="px-4 py-8 flex justify-center print:block print:p-0">
        {loadError ? (
          <div className="max-w-sm rounded-xl border border-[#E2DFD7] bg-white px-6 py-8 text-center text-sm text-[#1D1C1A]">
            {loadError}
          </div>
        ) : !assetsLoaded ? (
          <div className="max-w-sm rounded-xl border border-[#E2DFD7] bg-white px-6 py-8 text-center text-sm text-[#66615A]">
            Preparing practice sheet…
          </div>
        ) : entries.length === 0 ? (
          <div className="max-w-sm rounded-xl border border-[#E2DFD7] bg-white px-6 py-8 text-center text-sm text-[#66615A]">
            No kanji found to print.
          </div>
        ) : (
          <PrintablePracticeSheet
            entries={entries}
            options={options}
            strokesByChar={strokesByChar}
            showAllPages
            zoomScale={screenScale}
            printRootId="practice-sheet-print-root"
          />
        )}
      </main>
    </div>
  );
}
