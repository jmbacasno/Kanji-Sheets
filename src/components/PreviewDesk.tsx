import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Minus,
  Plus,
  Printer,
  Scan,
} from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';
import { cn } from '@/utils/cn';

const MIN_SCALE = 0.25;
const MAX_SCALE = 2;
const ZOOM_STEP = 0.25;

interface PreviewDeskProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  pageCount: number;
  resetPageTick: number;
  forceRenderAll?: boolean;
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
  forceRenderAll = false,
  onSheetContextMenu,
  onPrint,
  onLoadStarter,
}: PreviewDeskProps) {
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const fitScaleRef = useRef(1);
  const isFitModeRef = useRef(true);
  const syncRafRef = useRef(0);

  const [currentPage, setCurrentPage] = useState(0);
  const [zoomPct, setZoomPct] = useState(100);
  const [isFitMode, setIsFitMode] = useState(true);
  const [draftPageInput, setDraftPageInput] = useState<string | null>(null);
  const [wrapperEl, setWrapperEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    setCurrentPage(0);
    const ref = transformRef.current;
    const wrapper = ref?.instance.wrapperComponent;
    const content = ref?.instance.contentComponent;
    if (!ref || !wrapper || !content) return;
    window.requestAnimationFrame(() => {
      const { scale, positionX } = ref.instance.state;
      const scaledH = content.offsetHeight * scale;
      const nextY =
        wrapper.clientHeight > scaledH
          ? (wrapper.clientHeight - scaledH) / 2
          : 0;
      ref.setTransform(positionX, nextY, scale, 0);
    });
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
  const deferredRenderPageIndex = useDeferredValue(safePageIndex);

  const computeFitScale = useCallback((ref: ReactZoomPanPinchRef) => {
    const wrapper = ref.instance.wrapperComponent;
    const content = ref.instance.contentComponent;
    if (!wrapper || !content || content.offsetWidth <= 0) return null;
    const rawScale = wrapper.clientWidth / content.offsetWidth;
    return Math.max(MIN_SCALE, Math.min(1, rawScale));
  }, []);

  const applyFit = useCallback(
    (ref: ReactZoomPanPinchRef, preserveTop = false) => {
      const wrapper = ref.instance.wrapperComponent;
      const content = ref.instance.contentComponent;
      const nextScale = computeFitScale(ref);
      if (!wrapper || !content || nextScale === null) return;

      fitScaleRef.current = nextScale;
      isFitModeRef.current = true;
      setIsFitMode(true);
      setZoomPct(Math.round(nextScale * 100));

      const scaledW = content.offsetWidth * nextScale;
      const scaledH = content.offsetHeight * nextScale;
      const posX =
        wrapper.clientWidth > scaledW
          ? (wrapper.clientWidth - scaledW) / 2
          : 0;

      let posY = 0;
      if (wrapper.clientHeight > scaledH) {
        posY = (wrapper.clientHeight - scaledH) / 2;
      } else if (preserveTop) {
        const currentScale = ref.instance.state.scale || 1;
        const currentRatio =
          (ref.instance.state.positionY / currentScale) * nextScale;
        const minY = wrapper.clientHeight - scaledH;
        posY = Math.max(minY, Math.min(0, currentRatio));
      }

      ref.setTransform(posX, posY, nextScale, 0);
    },
    [computeFitScale]
  );

  const handleInit = useCallback(
    (ref: ReactZoomPanPinchRef) => {
      transformRef.current = ref;
      setWrapperEl(ref.instance.wrapperComponent ?? null);
      // Wait one frame so fonts/paper dimensions settle before measuring fit width
      window.requestAnimationFrame(() => {
        applyFit(ref, false);
      });
    },
    [applyFit]
  );

  // Re-fit when container resizes (only while in Fit mode)
  useEffect(() => {
    if (!wrapperEl) return;

    const observer = new ResizeObserver(() => {
      const ref = transformRef.current;
      if (!ref) return;
      const nextFit = computeFitScale(ref);
      if (nextFit !== null) {
        fitScaleRef.current = nextFit;
      }
      if (isFitModeRef.current) {
        applyFit(ref, true);
      }
    });

    observer.observe(wrapperEl);
    return () => observer.disconnect();
  }, [wrapperEl, computeFitScale, applyFit]);

  // Re-fit when paper size changes so width stays cleanly fitted
  useEffect(() => {
    const ref = transformRef.current;
    if (!ref || entries.length === 0) return;
    const raf = window.requestAnimationFrame(() => {
      if (isFitModeRef.current) {
        applyFit(ref, false);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [options.paperSize, entries.length, applyFit]);

  const handleTransform = useCallback(
    (
      ref: ReactZoomPanPinchRef,
      state: { scale: number; positionX: number; positionY: number }
    ) => {
      const nextPct = Math.round(state.scale * 100);
      setZoomPct((prev) => (prev === nextPct ? prev : nextPct));

      const matchesFit = Math.abs(state.scale - fitScaleRef.current) < 0.015;
      isFitModeRef.current = matchesFit;
      setIsFitMode((prev) => (prev === matchesFit ? prev : matchesFit));

      if (syncRafRef.current) return;
      syncRafRef.current = window.requestAnimationFrame(() => {
        syncRafRef.current = 0;
        const wrapper = ref.instance.wrapperComponent;
        const content = ref.instance.contentComponent;
        if (!wrapper || !content) return;

        const frames = content.querySelectorAll<HTMLElement>(
          '[data-sheet-page-index]'
        );
        if (frames.length <= 1) return;

        const wrapperTop = wrapper.getBoundingClientRect().top;
        const scaledGap = 32 * state.scale;
        let closestIndex = 0;
        let closestDistance = Number.POSITIVE_INFINITY;

        frames.forEach((frame) => {
          const rect = frame.getBoundingClientRect();
          const idx = Number(frame.dataset.sheetPageIndex ?? '0');
          const distance = Math.abs(rect.top - wrapperTop - scaledGap);
          if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = idx;
          }
        });

        setCurrentPage((prev) => (prev === closestIndex ? prev : closestIndex));
      });
    },
    []
  );

  const handleJumpToPage = useCallback(
    (pageIndex: number) => {
      if (pageCount === 0) return;
      const clamped = Math.max(0, Math.min(pageIndex, pageCount - 1));
      setCurrentPage(clamped);

      const ref = transformRef.current;
      const wrapper = ref?.instance.wrapperComponent;
      const content = ref?.instance.contentComponent;
      const target = content?.querySelector<HTMLElement>(
        `[data-sheet-page-index="${clamped}"]`
      );
      if (!ref || !wrapper || !content || !target) return;

      const { scale, positionX } = ref.instance.state;
      const contentRect = content.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const unscaledTop = (targetRect.top - contentRect.top) / scale;
      const scaledH = content.offsetHeight * scale;
      const minY = Math.min(0, wrapper.clientHeight - scaledH);
      const nextY =
        wrapper.clientHeight >= scaledH
          ? (wrapper.clientHeight - scaledH) / 2
          : Math.max(minY, Math.min(0, -(unscaledTop * scale) + 32 * scale));

      ref.setTransform(positionX, nextY, scale, 0);
    },
    [pageCount]
  );

  const handleZoomOut = useCallback(() => {
    const ref = transformRef.current;
    if (!ref) return;
    isFitModeRef.current = false;
    setIsFitMode(false);
    void ref.zoomOut(ZOOM_STEP, 150);
  }, []);

  const handleZoomIn = useCallback(() => {
    const ref = transformRef.current;
    if (!ref) return;
    isFitModeRef.current = false;
    setIsFitMode(false);
    void ref.zoomIn(ZOOM_STEP, 150);
  }, []);

  const handleZoomFit = useCallback(() => {
    const ref = transformRef.current;
    if (!ref) return;
    applyFit(ref, true);
  }, [applyFit]);

  if (entries.length === 0) {
    return (
      <main className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-canvas print:block print:min-h-0 print:overflow-visible print:bg-white">
        <div className="print:hidden flex-1 min-h-0 p-5 sm:p-8 lg:p-10 flex items-center justify-center">
          <div className="max-w-sm w-full rounded-xl border border-dashed border-border bg-panel px-6 py-12 text-center space-y-4">
            <div className="mx-auto w-11 h-11 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-foreground">
                No kanji selected
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Pick kanji from the side panel to build your printable practice sheet. Right-click the preview anytime to focus on a kanji or print.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadStarter}
              className="h-9 px-4 rounded-lg bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Load starter set (5)
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-canvas overflow-hidden print:block print:min-h-0 print:overflow-visible print:bg-white">
      <TransformWrapper
        ref={transformRef}
        initialScale={1}
        minScale={MIN_SCALE}
        maxScale={MAX_SCALE}
        limitToBounds
        centerZoomedOut
        disablePadding
        wheel={{ activationKeys: ['Control', 'Meta'], step: 0.12 }}
        trackPadPanning={{ disabled: false, speed: 1, velocityDisabled: true }}
        panning={{ allowRightClickPan: false, velocityDisabled: false }}
        pinch={{ allowPanning: true, step: 5 }}
        doubleClick={{ disabled: true }}
        onInit={handleInit}
        onTransform={handleTransform}
      >
        <TransformComponent
          wrapperClass="rzpp-print-wrapper !w-full !h-full print:!block print:!w-full print:!h-auto print:!overflow-visible"
          contentClass="rzpp-print-content print:!block print:!w-full print:!h-auto print:!transform-none"
        >
          <div className="px-5 sm:px-8 lg:px-10 py-8 print:p-0 print:block print:w-full">
            <PrintablePracticeSheet
              entries={entries}
              options={options}
              strokesByChar={strokesByChar}
              showAllPages
              zoomScale={1}
              renderCenterIndex={deferredRenderPageIndex}
              renderRadius={2}
              forceRenderAll={forceRenderAll}
              onSheetContextMenu={onSheetContextMenu}
            />
          </div>
        </TransformComponent>
      </TransformWrapper>

      {/* Floating Bottom-Center Controls */}
      <div
        role="toolbar"
        aria-label="Sheet preview controls"
        className="print:hidden absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-1.5rem)] rounded-full border border-border bg-panel/95 backdrop-blur-sm shadow-[0_10px_30px_-8px_rgba(0,0,0,0.2),0_4px_12px_-4px_rgba(0,0,0,0.1)] px-2 py-1.5 flex items-center gap-1"
      >
        {/* Page navigation: < [input] of [total] > */}
        <div className="flex items-center gap-1" aria-label="Page navigation">
          <button
            type="button"
            aria-label="Previous page"
            title="Previous page"
            disabled={safePageIndex <= 0}
            onClick={() => handleJumpToPage(safePageIndex - 1)}
            className="h-8 w-7 rounded-full hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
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
              className="h-7 w-9 rounded-md border border-border bg-background text-center text-xs font-medium tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring/35 disabled:opacity-70"
            />
            <span>of</span>
            <span className="tabular-nums font-medium text-foreground">
              {pageCount}
            </span>
          </div>

          <button
            type="button"
            aria-label="Next page"
            title="Next page"
            disabled={safePageIndex >= pageCount - 1}
            onClick={() => handleJumpToPage(safePageIndex + 1)}
            className="h-8 w-7 rounded-full hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <span className="h-5 w-px bg-border mx-1 shrink-0" aria-hidden="true" />

        {/* Zoom controls: - [percent] + [fit] */}
        <div className="flex items-center gap-0.5" aria-label="Zoom controls">
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            disabled={zoomPct <= MIN_SCALE * 100}
            onClick={handleZoomOut}
            className="hidden sm:inline-flex h-8 w-7 rounded-full hover:bg-muted items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <span
            aria-live="polite"
            className="min-w-[38px] text-center text-xs font-medium tabular-nums text-foreground whitespace-nowrap"
          >
            {zoomPct}%
          </span>

          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={zoomPct >= MAX_SCALE * 100}
            onClick={handleZoomIn}
            className="hidden sm:inline-flex h-8 w-7 rounded-full hover:bg-muted items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Fit to width"
            title="Fit to width"
            aria-pressed={isFitMode}
            onClick={handleZoomFit}
            className={cn(
              'h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-0.5',
              isFitMode
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            )}
          >
            <Scan className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <span className="h-5 w-px bg-border mx-1 shrink-0" aria-hidden="true" />

        <button
          type="button"
          aria-label="Print sheet"
          title="Print sheet"
          onClick={onPrint}
          className="h-8 w-8 rounded-full bg-[#A92F25] hover:bg-[#8E261E] active:scale-[0.96] text-white inline-flex items-center justify-center transition-all cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
});
