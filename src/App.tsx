import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Menu,
  Minus,
  Plus,
  Printer,
  Scan,
} from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  PAPER_DIMENSIONS,
  type PracticeSheetOptions,
  type SavedSheetPreset,
} from '@/types/sheet';
import { loadKanjiDataset, loadKanjiStrokes } from '@/data/kanjiDataset';
import { STARTER_KANJI } from '@/data/presets';
import { paginatePracticeSheet } from '@/utils/paginatePracticeSheet';
import {
  loadLastSession,
  loadSavedSheets,
  persistSavedSheets,
  saveLastSession,
} from '@/utils/savedSheets';
import { SidePanel } from '@/components/SidePanel';
import { PrintablePracticeSheet } from '@/components/PrintablePracticeSheet';
import {
  SheetContextMenu,
  type SheetContextMenuState,
} from '@/components/SheetContextMenu';
import { QuickZoomPreviewModal } from '@/components/QuickZoomPreviewModal';
import { cn } from '@/utils/cn';

const MIN_ZOOM = 25;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;

type ZoomMode = 'fit' | number;

export function App() {
  const [kanjiList, setKanjiList] = useState<KanjiEntry[]>([]);
  const [isLoadingKanji, setIsLoadingKanji] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [strokesByChar, setStrokesByChar] = useState<
    Record<string, KanjiStrokeData>
  >({});

  const [selectedChars, setSelectedChars] = useState<string[]>(() => {
    const saved = loadLastSession();
    return saved?.selectedChars && saved.selectedChars.length > 0
      ? saved.selectedChars
      : STARTER_KANJI;
  });

  const [options, setOptions] = useState<PracticeSheetOptions>(() => {
    const saved = loadLastSession();
    if (saved?.title) {
      return { ...DEFAULT_PRACTICE_SHEET_OPTIONS, title: saved.title };
    }
    return DEFAULT_PRACTICE_SHEET_OPTIONS;
  });

  const [savedSheets, setSavedSheets] = useState<SavedSheetPreset[]>(() =>
    loadSavedSheets()
  );

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('kanji-grid-theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  const [currentPage, setCurrentPage] = useState(0);
  const [draftPageInput, setDraftPageInput] = useState<string | null>(null);
  const [zoom, setZoom] = useState<ZoomMode>('fit');
  const [fitZoomPct, setFitZoomPct] = useState(88);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const paperCanvasRef = useRef<HTMLDivElement | null>(null);

  const [contextMenu, setContextMenu] = useState<SheetContextMenuState | null>(
    null
  );
  const [focusEntry, setFocusEntry] = useState<KanjiEntry | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('kanji-grid-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Persist current selection and title in localStorage
  useEffect(() => {
    saveLastSession({ selectedChars, title: options.title });
  }, [selectedChars, options.title]);

  // Load Joyo kanji dataset and KanjiVG stroke dataset
  useEffect(() => {
    let cancelled = false;

    void loadKanjiDataset()
      .then((list) => {
        if (cancelled) return;
        setKanjiList(list);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError('Could not load the kanji dataset. Please refresh.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingKanji(false);
      });

    void loadKanjiStrokes()
      .then((strokes) => {
        if (cancelled) return;
        setStrokesByChar(strokes);
      })
      .catch(() => {
        // Fallback typography will render gracefully if stroke file fails
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const kanjiByChar = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      map.set(entry.character, entry);
    }
    return map;
  }, [kanjiList]);

  const selectedEntries = useMemo(
    () =>
      selectedChars
        .map((ch) => kanjiByChar.get(ch))
        .filter((k): k is KanjiEntry => Boolean(k)),
    [selectedChars, kanjiByChar]
  );

  const pages = useMemo(
    () => paginatePracticeSheet(selectedEntries, options),
    [selectedEntries, options]
  );

  const safePageIndex =
    pages.length === 0 ? 0 : Math.min(currentPage, pages.length - 1);

  const effectiveZoomPct = zoom === 'fit' ? fitZoomPct : zoom;

  const zoomAnchorRef = useRef<{
    pageIndex: number;
    pageRx: number;
    pageRy: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const captureZoomAnchor = useCallback((clientX?: number, clientY?: number) => {
    const container = paperCanvasRef.current;
    if (!container) return;
    const frames = container.querySelectorAll<HTMLElement>(
      '[data-sheet-page-index]'
    );
    if (frames.length === 0) return;

    const containerRect = container.getBoundingClientRect();
    const focalX = clientX ?? containerRect.left + containerRect.width / 2;
    const focalY = clientY ?? containerRect.top + containerRect.height / 2;

    let bestFrame = frames[0];
    let bestDist = Number.POSITIVE_INFINITY;
    frames.forEach((frame) => {
      const rect = frame.getBoundingClientRect();
      const dist =
        focalY < rect.top
          ? rect.top - focalY
          : focalY > rect.bottom
            ? focalY - rect.bottom
            : 0;
      if (dist < bestDist) {
        bestDist = dist;
        bestFrame = frame;
      }
    });

    const pageRect = bestFrame.getBoundingClientRect();
    if (pageRect.width <= 0 || pageRect.height <= 0) return;

    zoomAnchorRef.current = {
      pageIndex: Number(bestFrame.dataset.sheetPageIndex ?? '0'),
      pageRx: (focalX - pageRect.left) / pageRect.width,
      pageRy: (focalY - pageRect.top) / pageRect.height,
      offsetX: focalX - containerRect.left,
      offsetY: focalY - containerRect.top,
    };
  }, []);

  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    if (!anchor) return;
    zoomAnchorRef.current = null;

    const container = paperCanvasRef.current;
    const target = container?.querySelector<HTMLElement>(
      `[data-sheet-page-index="${anchor.pageIndex}"]`
    );
    if (!container || !target) return;

    const containerRect = container.getBoundingClientRect();
    const pageRect = target.getBoundingClientRect();
    const desiredX = containerRect.left + anchor.offsetX;
    const desiredY = containerRect.top + anchor.offsetY;
    const actualX = pageRect.left + anchor.pageRx * pageRect.width;
    const actualY = pageRect.top + anchor.pageRy * pageRect.height;

    container.scrollLeft += actualX - desiredX;
    container.scrollTop += actualY - desiredY;
  }, [zoom]);

  const handleZoomOut = useCallback(() => {
    const next = Math.max(
      MIN_ZOOM,
      zoom === 'fit'
        ? Math.floor((fitZoomPct - 1) / ZOOM_STEP) * ZOOM_STEP
        : zoom - ZOOM_STEP
    );
    if (next === effectiveZoomPct && zoom !== 'fit') return;
    captureZoomAnchor();
    setZoom(next);
  }, [zoom, fitZoomPct, effectiveZoomPct, captureZoomAnchor]);

  const handleZoomIn = useCallback(() => {
    const next = Math.min(
      MAX_ZOOM,
      zoom === 'fit'
        ? Math.ceil((fitZoomPct + 1) / ZOOM_STEP) * ZOOM_STEP
        : zoom + ZOOM_STEP
    );
    if (next === effectiveZoomPct && zoom !== 'fit') return;
    captureZoomAnchor();
    setZoom(next);
  }, [zoom, fitZoomPct, effectiveZoomPct, captureZoomAnchor]);

  const handleZoomFit = useCallback(() => {
    if (zoom === 'fit') return;
    captureZoomAnchor();
    setZoom('fit');
  }, [zoom, captureZoomAnchor]);

  const handleFitScaleChange = useCallback((scale: number) => {
    setFitZoomPct(Math.round(scale * 100));
  }, []);

  const effectiveZoomPctRef = useRef(effectiveZoomPct);
  useEffect(() => {
    effectiveZoomPctRef.current = effectiveZoomPct;
  }, [effectiveZoomPct]);

  // Two-finger pinch-to-zoom on the preview canvas (keeps 1-finger pan/scroll native)
  useEffect(() => {
    const container = paperCanvasRef.current;
    if (!container) return;

    let startDist = 0;
    let startZoom = effectiveZoomPctRef.current;
    let pendingZoom: number | null = null;
    let lastMidX = 0;
    let lastMidY = 0;
    let rafId = 0;

    const getDistance = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        startDist = getDistance(e.touches[0], e.touches[1]);
        startZoom = effectiveZoomPctRef.current;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || startDist <= 0) return;
      e.preventDefault();
      const dist = getDistance(e.touches[0], e.touches[1]);
      lastMidX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      lastMidY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const next = Math.max(
        MIN_ZOOM,
        Math.min(MAX_ZOOM, Math.round(startZoom * (dist / startDist)))
      );
      pendingZoom = next;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          if (pendingZoom !== null) {
            if (pendingZoom !== effectiveZoomPctRef.current) {
              captureZoomAnchor(lastMidX, lastMidY);
              setZoom(pendingZoom);
            }
            pendingZoom = null;
          }
        });
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        startDist = 0;
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [captureZoomAnchor]);

  const handleJumpToPage = useCallback(
    (pageIndex: number) => {
      if (pages.length === 0) return;
      const clamped = Math.max(0, Math.min(pageIndex, pages.length - 1));
      setCurrentPage(clamped);
      const container = paperCanvasRef.current;
      const target = container?.querySelector<HTMLElement>(
        `[data-sheet-page-index="${clamped}"]`
      );
      if (container && target) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const rawTop =
          container.scrollTop + (targetRect.top - containerRect.top) - 24;
        const maxTop = Math.max(
          0,
          container.scrollHeight - container.clientHeight
        );
        container.scrollTop = Math.max(0, Math.min(rawTop, maxTop));
      }
    },
    [pages.length]
  );

  // Keep page indicator synced while scrolling through pages
  useEffect(() => {
    const container = paperCanvasRef.current;
    if (!container || pages.length <= 1) return;

    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const frames = container.querySelectorAll<HTMLElement>(
          '[data-sheet-page-index]'
        );
        if (frames.length === 0) return;

        const containerTop = container.getBoundingClientRect().top;
        let closestIndex = 0;
        let closestDistance = Number.POSITIVE_INFINITY;

        frames.forEach((frame) => {
          const rect = frame.getBoundingClientRect();
          const idx = Number(frame.dataset.sheetPageIndex ?? '0');
          // Prefer the page whose top is closest to the viewport top
          const distance = Math.abs(rect.top - containerTop - 24);
          if (distance < closestDistance) {
            closestDistance = distance;
            closestIndex = idx;
          }
        });

        setCurrentPage((prev) => (prev === closestIndex ? prev : closestIndex));
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [pages.length]);

  const handleToggleChar = useCallback((character: string) => {
    setSelectedChars((prev) =>
      prev.includes(character)
        ? prev.filter((c) => c !== character)
        : [...prev, character]
    );
  }, []);

  const handleAddChars = useCallback(
    (characters: string[]) => {
      let addedCount = 0;
      setSelectedChars((prev) => {
        const seen = new Set(prev);
        const added: string[] = [];
        for (const ch of characters) {
          if (!seen.has(ch)) {
            seen.add(ch);
            added.push(ch);
          }
        }
        addedCount = added.length;
        return added.length > 0 ? [...prev, ...added] : prev;
      });
      if (addedCount > 0) {
        showToast(`Added ${addedCount} ${addedCount === 1 ? 'kanji' : 'kanji'} to sheet.`);
      }
    },
    [showToast]
  );

  const handleReplaceChars = useCallback(
    (characters: string[]) => {
      setSelectedChars(characters);
      setCurrentPage(0);
      showToast(`Loaded ${characters.length} kanji.`);
    },
    [showToast]
  );

  const handleRemoveChar = useCallback((character: string) => {
    setSelectedChars((prev) => prev.filter((c) => c !== character));
  }, []);

  const handleMoveChar = useCallback((index: number, direction: -1 | 1) => {
    setSelectedChars((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }, []);

  const handleReorderChar = useCallback((fromIndex: number, toIndex: number) => {
    setSelectedChars((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setSelectedChars([]);
    setCurrentPage(0);
  }, []);

  const handleOptionChange = useCallback(
    <K extends keyof PracticeSheetOptions>(
      key: K,
      value: PracticeSheetOptions[K]
    ) => {
      setOptions((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleResetOptions = useCallback(() => {
    setOptions(DEFAULT_PRACTICE_SHEET_OPTIONS);
    showToast('Sheet settings reset to defaults.');
  }, [showToast]);

  const handleSaveSheet = useCallback(
    (name: string) => {
      const nextPreset: SavedSheetPreset = {
        id: `sheet-${Date.now()}`,
        name,
        kanji: [...selectedChars],
        options: { ...options },
        savedAt: new Date().toISOString(),
      };
      setSavedSheets((prev) => {
        const next = [nextPreset, ...prev];
        persistSavedSheets(next);
        return next;
      });
      showToast(`Saved "${name}".`);
    },
    [selectedChars, options, showToast]
  );

  const handleLoadSheet = useCallback(
    (preset: SavedSheetPreset) => {
      setSelectedChars(preset.kanji);
      setOptions({ ...DEFAULT_PRACTICE_SHEET_OPTIONS, ...preset.options });
      setCurrentPage(0);
      showToast(`Loaded "${preset.name}".`);
    },
    [showToast]
  );

  const handleDeleteSheet = useCallback((id: string) => {
    setSavedSheets((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistSavedSheets(next);
      return next;
    });
  }, []);

  const handlePrint = useCallback(
    (customTitle?: string) => {
      if (selectedEntries.length === 0 && !focusEntry) return;
      const previousTitle = document.title;
      const nextTitle = (customTitle || options.title).trim();
      if (nextTitle) {
        document.title = nextTitle;
      }
      const restore = () => {
        document.title = previousTitle;
        window.removeEventListener('afterprint', restore);
      };
      window.addEventListener('afterprint', restore);
      window.print();
      window.setTimeout(restore, 1000);
    },
    [selectedEntries.length, focusEntry, options.title]
  );

  const handleOpenFocusSheet = useCallback((entry: KanjiEntry) => {
    setFocusEntry(entry);
  }, []);

  const handleSheetContextMenu = useCallback(
    (
      e: MouseEvent<HTMLElement>,
      pageIndex: number,
      entry?: KanjiEntry
    ) => {
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        pageIndex,
        entry,
      });
    },
    []
  );

  const contextEntryIndex = contextMenu?.entry
    ? selectedChars.indexOf(contextMenu.entry.character)
    : -1;

  const paperDim = PAPER_DIMENSIONS[options.paperSize];

  return (
    <div className="fixed inset-0 flex flex-col bg-background text-foreground overflow-hidden print:static print:inset-auto print:block print:h-auto print:min-h-0 print:overflow-visible print:bg-white">
      <style>{`@media print { @page { size: ${paperDim.cssSize}; margin: 0; } }`}</style>

      {/* Mobile Top Bar (hidden on desktop; app name lives in SidePanel) */}
      <header className="lg:hidden print:hidden h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] shrink-0 border-b border-border bg-panel px-4 flex items-center justify-between gap-4 z-30">
        <span className="font-display text-lg font-bold tracking-tight text-foreground whitespace-nowrap shrink-0">
          Kanji Sheet
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            aria-label="Open kanji panel"
            title="Kanji"
            className="h-9 w-9 rounded-lg hover:bg-muted text-foreground inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Split Studio */}
      <div
        className={cn(
          'flex-1 min-h-0 flex lg:grid lg:grid-cols-[400px_1fr] relative print:block print:min-h-0',
          focusEntry && 'print:hidden'
        )}
      >
        {/* Desktop Side Panel */}
        <div className="hidden lg:block print:hidden h-full min-h-0">
          <SidePanel
            kanjiList={kanjiList}
            isLoadingKanji={isLoadingKanji}
            loadError={loadError}
            selectedChars={selectedChars}
            options={options}
            theme={theme}
            onThemeChange={setTheme}
            savedSheets={savedSheets}
            onToggleChar={handleToggleChar}
            onAddChars={handleAddChars}
            onReplaceChars={handleReplaceChars}
            onRemoveChar={handleRemoveChar}
            onMoveChar={handleMoveChar}
            onReorderChar={handleReorderChar}
            onClearAll={handleClearAll}
            onOptionChange={handleOptionChange}
            onResetOptions={handleResetOptions}
            onSaveSheet={handleSaveSheet}
            onLoadSheet={handleLoadSheet}
            onDeleteSheet={handleDeleteSheet}
          />
        </div>

        {/* Mobile Slide-Over Side Panel */}
        {mobilePanelOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex print:hidden">
            <div
              className="fixed inset-0 bg-black/45"
              onClick={() => setMobilePanelOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-full max-w-[380px] h-full shadow-xl">
              <SidePanel
                kanjiList={kanjiList}
                isLoadingKanji={isLoadingKanji}
                loadError={loadError}
                selectedChars={selectedChars}
                options={options}
                theme={theme}
                onThemeChange={setTheme}
                savedSheets={savedSheets}
                onToggleChar={handleToggleChar}
                onAddChars={handleAddChars}
                onReplaceChars={handleReplaceChars}
                onRemoveChar={handleRemoveChar}
                onMoveChar={handleMoveChar}
                onReorderChar={handleReorderChar}
                onClearAll={handleClearAll}
                onOptionChange={handleOptionChange}
                onResetOptions={handleResetOptions}
                onSaveSheet={handleSaveSheet}
                onLoadSheet={handleLoadSheet}
                onDeleteSheet={handleDeleteSheet}
                onCloseMobile={() => setMobilePanelOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Right Side: Sheet Preview Desk */}
        <main className="relative flex-1 min-w-0 min-h-0 flex flex-col bg-canvas print:block print:min-h-0 print:overflow-visible print:bg-white">
          {/* Paper Canvas */}
          <div
            ref={paperCanvasRef}
            className="flex-1 min-h-0 overflow-x-auto overflow-y-auto overscroll-contain touch-pan-x touch-pan-y print:block print:min-h-0 print:p-0 print:overflow-visible"
          >
            {selectedEntries.length === 0 ? (
              <div className="print:hidden min-h-full p-5 sm:p-8 lg:p-10 flex items-center justify-center">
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
                    onClick={() => handleReplaceChars(STARTER_KANJI)}
                    className="h-9 px-4 rounded-lg bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Load starter set (5)
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  'p-5 sm:p-8 lg:p-10 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:pb-20 lg:pb-20 print:p-0 print:block print:min-w-0 print:max-w-none print:w-full',
                  zoom === 'fit'
                    ? 'w-full max-w-[820px] mx-auto print:mx-0'
                    : 'w-max min-w-full flex flex-col items-center'
                )}
              >
                <PrintablePracticeSheet
                  entries={selectedEntries}
                  options={options}
                  strokesByChar={strokesByChar}
                  activePageIndex={safePageIndex}
                  showAllPages
                  zoomScale={zoom === 'fit' ? undefined : zoom / 100}
                  onFitScaleChange={handleFitScaleChange}
                  onSheetContextMenu={handleSheetContextMenu}
                />
              </div>
            )}
          </div>

          {/* Floating Bottom-Center Controls */}
          {selectedEntries.length > 0 && (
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
                    disabled={pages.length <= 1}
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
                    {pages.length}
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Next page"
                  title="Next page"
                  disabled={safePageIndex >= pages.length - 1}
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
                  disabled={effectiveZoomPct <= MIN_ZOOM}
                  onClick={handleZoomOut}
                  className="hidden sm:inline-flex h-8 w-7 rounded-full hover:bg-muted items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <span
                  aria-live="polite"
                  className="min-w-[38px] text-center text-xs font-medium tabular-nums text-foreground whitespace-nowrap"
                >
                  {Math.round(effectiveZoomPct)}%
                </span>

                <button
                  type="button"
                  aria-label="Zoom in"
                  title="Zoom in"
                  disabled={effectiveZoomPct >= MAX_ZOOM}
                  onClick={handleZoomIn}
                  className="hidden sm:inline-flex h-8 w-7 rounded-full hover:bg-muted items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-label="Fit to width"
                  title="Fit to width"
                  aria-pressed={zoom === 'fit'}
                  onClick={handleZoomFit}
                  className={cn(
                    'h-8 w-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-0.5',
                    zoom === 'fit'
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
                onClick={() => handlePrint()}
                className="h-8 w-8 rounded-full bg-[#A92F25] hover:bg-[#8E261E] active:scale-[0.96] text-white inline-flex items-center justify-center transition-all cursor-pointer shrink-0"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Right-Click Context Menu */}
      <SheetContextMenu
        menu={contextMenu}
        entryIndex={contextEntryIndex}
        totalEntries={selectedChars.length}
        onClose={() => setContextMenu(null)}
        onPreviewSingleSheet={handleOpenFocusSheet}
        onPrint={() => handlePrint()}
        onMoveKanji={handleMoveChar}
        onRemoveKanji={handleRemoveChar}
      />

      {/* Single-Kanji Focus Sheet Modal */}
      <QuickZoomPreviewModal
        open={focusEntry !== null}
        entries={focusEntry ? [focusEntry] : []}
        options={
          focusEntry
            ? {
                ...options,
                title: `${focusEntry.character} Practice Sheet`,
                rowsPerKanji: 3,
              }
            : options
        }
        strokesByChar={strokesByChar}
        pageIndex={0}
        totalPages={1}
        label={
          focusEntry
            ? `${focusEntry.character} — Focus Sheet (3 rows)`
            : undefined
        }
        printableFocus={focusEntry !== null}
        onChangePage={() => {}}
        onClose={() => setFocusEntry(null)}
        onPrint={() =>
          handlePrint(
            focusEntry ? `${focusEntry.character} Practice Sheet` : undefined
          )
        }
      />

      {/* Subtle Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-foreground text-background px-4 py-2.5 text-xs font-medium shadow-lg animate-menu-in print:hidden"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
