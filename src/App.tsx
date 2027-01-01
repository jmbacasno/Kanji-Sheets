import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Minus,
  Moon,
  PanelLeft,
  Plus,
  Printer,
  Sun,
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
  const [isLoadingStrokes, setIsLoadingStrokes] = useState(true);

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
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStrokes(false);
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

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => {
      const current = prev === 'fit' ? fitZoomPct : prev;
      const next =
        prev === 'fit'
          ? Math.floor((current - 1) / ZOOM_STEP) * ZOOM_STEP
          : current - ZOOM_STEP;
      return Math.max(MIN_ZOOM, next);
    });
  }, [fitZoomPct]);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => {
      const current = prev === 'fit' ? fitZoomPct : prev;
      const next =
        prev === 'fit'
          ? Math.ceil((current + 1) / ZOOM_STEP) * ZOOM_STEP
          : current + ZOOM_STEP;
      return Math.min(MAX_ZOOM, next);
    });
  }, [fitZoomPct]);

  const handleFitScaleChange = useCallback((scale: number) => {
    setFitZoomPct(Math.round(scale * 100));
  }, []);

  const handleJumpToPage = useCallback(
    (pageIndex: number) => {
      if (pages.length === 0) return;
      const clamped = Math.max(0, Math.min(pageIndex, pages.length - 1));
      setCurrentPage(clamped);
      const container = paperCanvasRef.current;
      const target = container?.querySelector<HTMLElement>(
        `[data-sheet-page-index="${clamped}"]`
      );
      if (target) {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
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
    <div className="min-h-screen lg:h-screen flex flex-col bg-background text-foreground lg:overflow-hidden print:block print:h-auto print:min-h-0 print:overflow-visible print:bg-white">
      <style>{`@media print { @page { size: ${paperDim.cssSize}; margin: 0; } }`}</style>

      {/* Top Bar */}
      <header className="print:hidden h-14 shrink-0 border-b border-border bg-panel px-4 lg:px-6 flex items-center justify-between gap-4 z-30">
        <span className="font-display text-lg font-bold tracking-tight text-foreground whitespace-nowrap shrink-0">
          Kanji Sheet
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            aria-label="Open kanji panel"
            title="Kanji"
            className="lg:hidden h-9 w-9 sm:w-auto sm:px-3 rounded-lg border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <PanelLeft className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Kanji</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="h-9 w-9 sm:w-auto sm:px-3 rounded-lg border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {theme === 'dark' ? 'Light' : 'Dark'}
            </span>
          </button>

          <button
            type="button"
            disabled={selectedEntries.length === 0}
            onClick={() => handlePrint()}
            aria-label="Print"
            title="Print"
            className="h-9 w-9 sm:w-auto sm:px-4 rounded-lg bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Print</span>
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
        <main className="flex-1 min-w-0 min-h-0 flex flex-col bg-canvas print:block print:min-h-0 print:overflow-visible print:bg-white">
          {/* Preview Toolbar */}
          <div className="print:hidden min-h-11 px-4 lg:px-6 py-2 border-b border-border bg-panel/80 backdrop-blur-xs flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
              <span className="font-medium text-foreground whitespace-nowrap">
                Sheet preview
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{paperDim.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">
                {pages.length} {pages.length === 1 ? 'page' : 'pages'}
              </span>
              {isLoadingStrokes && options.showStrokeOrder && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    <span>Loading strokes…</span>
                  </span>
                </>
              )}
              <span className="hidden xl:inline text-muted-foreground/80">
                <span aria-hidden="true" className="mr-2">·</span>
                Right-click sheet to preview
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Page jump navigation */}
              {pages.length > 1 && (
                <div
                  className="flex items-center gap-1"
                  aria-label="Page navigation"
                >
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={safePageIndex <= 0}
                    onClick={() => handleJumpToPage(safePageIndex - 1)}
                    className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  <select
                    aria-label="Jump to page"
                    value={safePageIndex}
                    onChange={(e) => handleJumpToPage(Number(e.target.value))}
                    className="h-7 px-2 rounded-md border border-border bg-panel text-xs font-medium tabular-nums text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer"
                  >
                    {pages.map((page) => (
                      <option key={`jump-${page.pageIndex}`} value={page.pageIndex}>
                        {page.pageIndex + 1} / {pages.length}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={safePageIndex >= pages.length - 1}
                    onClick={() => handleJumpToPage(safePageIndex + 1)}
                    className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Zoom controls */}
              <div className="flex items-center gap-1" aria-label="Zoom controls">
                <button
                  type="button"
                  aria-label="Zoom out"
                  title="Zoom out"
                  disabled={effectiveZoomPct <= MIN_ZOOM}
                  onClick={handleZoomOut}
                  className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <span
                  aria-live="polite"
                  className="min-w-[42px] text-center text-xs font-medium tabular-nums text-foreground whitespace-nowrap"
                >
                  {Math.round(effectiveZoomPct)}%
                </span>

                <button
                  type="button"
                  aria-label="Zoom in"
                  title="Zoom in"
                  disabled={effectiveZoomPct >= MAX_ZOOM}
                  onClick={handleZoomIn}
                  className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  aria-pressed={zoom === 'fit'}
                  onClick={() => setZoom('fit')}
                  className={cn(
                    'h-7 px-2.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    zoom === 'fit'
                      ? 'border-foreground/20 bg-foreground text-background'
                      : 'border-border bg-panel text-foreground hover:bg-muted'
                  )}
                >
                  Fit
                </button>
              </div>
            </div>
          </div>

          {/* Paper Canvas */}
          <div
            ref={paperCanvasRef}
            className="flex-1 min-h-0 overflow-x-auto overflow-y-auto print:block print:min-h-0 print:p-0 print:overflow-visible"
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
                  'p-5 sm:p-8 lg:p-10 print:p-0 print:block print:min-w-0 print:max-w-none print:w-full',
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
