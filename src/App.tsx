import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Layers,
  Loader2,
  Moon,
  PanelLeft,
  Printer,
  Square,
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
  generatePracticeSheetPdf,
  printPracticeSheetPdf,
} from '@/utils/generatePracticeSheetPdf';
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
import { PdfPreviewModal } from '@/components/PdfPreviewModal';
import { cn } from '@/utils/cn';

type ZoomPreset = 'fit' | 75 | 100 | 125;

interface PdfModalState {
  open: boolean;
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  label?: string;
}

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
  const [showAllPages, setShowAllPages] = useState(false);
  const [zoom, setZoom] = useState<ZoomPreset>('fit');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [contextMenu, setContextMenu] = useState<SheetContextMenuState | null>(
    null
  );
  const [quickPreviewPage, setQuickPreviewPage] = useState<number | null>(null);
  const [pdfModal, setPdfModal] = useState<PdfModalState>({
    open: false,
    entries: [],
    options: DEFAULT_PRACTICE_SHEET_OPTIONS,
  });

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

  const handleDownloadPdf = useCallback(async () => {
    if (selectedEntries.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      await generatePracticeSheetPdf({
        entries: selectedEntries,
        options,
        strokesByChar,
      });
      showToast('Practice sheet PDF downloaded.');
    } catch {
      showToast('Could not generate PDF. Try printing instead.');
    } finally {
      setIsExporting(false);
    }
  }, [selectedEntries, isExporting, options, strokesByChar, showToast]);

  const handlePrint = useCallback(async () => {
    if (selectedEntries.length === 0 || isPrinting) return;
    setIsPrinting(true);
    try {
      await printPracticeSheetPdf({
        entries: selectedEntries,
        options,
        strokesByChar,
      });
    } catch {
      window.print();
    } finally {
      setIsPrinting(false);
    }
  }, [selectedEntries, isPrinting, options, strokesByChar]);

  const openFullPdfPreview = useCallback(() => {
    if (selectedEntries.length === 0) return;
    setPdfModal({
      open: true,
      entries: selectedEntries,
      options,
      label: options.title.trim() || 'Kanji Practice Sheet',
    });
  }, [selectedEntries, options]);

  const openSinglePdfPreview = useCallback(
    (entry: KanjiEntry) => {
      setPdfModal({
        open: true,
        entries: [entry],
        options: {
          ...options,
          title: `${entry.character} Practice Sheet`,
          rowsPerKanji: 3,
        },
        label: `${entry.character} — Focus Sheet (3 rows)`,
      });
    },
    [options]
  );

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

      {/* Top Bar (3-zone contract) */}
      <header className="print:hidden h-14 shrink-0 border-b border-border bg-panel px-4 lg:px-6 flex items-center justify-between gap-8 z-30">
        <span className="font-display text-lg font-bold tracking-tight text-foreground whitespace-nowrap shrink-0">
          Kanji Sheet
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <button
            type="button"
            disabled={selectedEntries.length === 0}
            onClick={openFullPdfPreview}
            className="hover:text-foreground disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
          >
            Preview PDF
          </button>
          <button
            type="button"
            disabled={selectedEntries.length === 0 || isPrinting}
            onClick={() => {
              void handlePrint();
            }}
            className="hover:text-foreground disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default inline-flex items-center gap-1.5"
          >
            {isPrinting && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isPrinting ? 'Preparing…' : 'Print'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="hover:text-foreground transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            className="lg:hidden h-9 px-3 rounded-lg border border-border bg-panel text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <PanelLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kanji</span>
          </button>

          <button
            type="button"
            disabled={selectedEntries.length === 0 || isExporting}
            onClick={() => {
              void handleDownloadPdf();
            }}
            className="h-9 px-4 rounded-lg bg-[#A92F25] hover:bg-[#8E261E] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isExporting ? 'Generating…' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      {/* Main Split Studio */}
      <div className="flex-1 min-h-0 flex lg:grid lg:grid-cols-[400px_1fr] relative print:block print:min-h-0">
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
              {/* View mode: Single vs All Pages */}
              {pages.length > 1 && (
                <div className="flex items-center gap-0.5 p-0.5 bg-muted rounded-md">
                  <button
                    type="button"
                    aria-pressed={!showAllPages}
                    onClick={() => setShowAllPages(false)}
                    title="Single page view"
                    className={cn(
                      'h-6 px-2 rounded text-xs inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap',
                      !showAllPages
                        ? 'bg-panel text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Square className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Single</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={showAllPages}
                    onClick={() => setShowAllPages(true)}
                    title="All pages view"
                    className={cn(
                      'h-6 px-2 rounded text-xs inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap',
                      showAllPages
                        ? 'bg-panel text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">All</span>
                  </button>
                </div>
              )}

              {/* Pagination */}
              {pages.length > 1 && !showAllPages && (
                <div
                  className="flex items-center gap-1"
                  aria-label="Page navigation"
                >
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={safePageIndex <= 0}
                    onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                    className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs tabular-nums font-medium text-foreground px-1.5 whitespace-nowrap">
                    {safePageIndex + 1} / {pages.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={safePageIndex >= pages.length - 1}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(pages.length - 1, p + 1))
                    }
                    className="h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Zoom selector */}
              <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-muted rounded-md">
                {(['fit', 75, 100, 125] as const).map((level) => (
                  <button
                    key={String(level)}
                    type="button"
                    aria-pressed={zoom === level}
                    onClick={() => setZoom(level)}
                    className={cn(
                      'h-6 px-2 rounded text-[11px] font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap',
                      zoom === level
                        ? 'bg-panel text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {level === 'fit' ? 'Fit' : `${level}%`}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={selectedEntries.length === 0}
                onClick={openFullPdfPreview}
                className="h-7 px-2.5 rounded-md border border-border bg-panel hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Preview</span>
              </button>

              <button
                type="button"
                disabled={selectedEntries.length === 0 || isPrinting}
                onClick={() => {
                  void handlePrint();
                }}
                aria-label="Print sheet"
                className="md:hidden h-7 w-7 rounded-md border border-border bg-panel hover:bg-muted inline-flex items-center justify-center text-foreground disabled:opacity-40 cursor-pointer"
              >
                {isPrinting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Printer className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Paper Canvas */}
          <div className="flex-1 min-h-0 overflow-auto p-5 sm:p-8 lg:p-10 flex justify-center items-start print:block print:min-h-0 print:p-0 print:overflow-visible">
            {selectedEntries.length === 0 ? (
              <div className="print:hidden my-auto max-w-sm w-full rounded-xl border border-dashed border-border bg-panel px-6 py-12 text-center space-y-4">
                <div className="mx-auto w-11 h-11 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                  <FileText className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading text-lg font-bold text-foreground">
                    No kanji selected
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Pick kanji from the side panel to generate your printable practice sheet. Right-click the preview anytime to open PDF preview.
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
            ) : (
              <div
                className={cn(
                  'flex justify-center print:block print:mx-0 print:max-w-none print:w-full',
                  zoom === 'fit' ? 'w-full max-w-[820px]' : 'w-max mx-auto'
                )}
              >
                <PrintablePracticeSheet
                  entries={selectedEntries}
                  options={options}
                  strokesByChar={strokesByChar}
                  activePageIndex={safePageIndex}
                  showAllPages={showAllPages}
                  zoomScale={zoom === 'fit' ? undefined : zoom / 100}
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
        onPreviewFullPdf={openFullPdfPreview}
        onPreviewSinglePdf={openSinglePdfPreview}
        onQuickZoomPreview={(idx) => setQuickPreviewPage(idx)}
        onPrint={() => {
          void handlePrint();
        }}
        onDownloadPdf={() => {
          void handleDownloadPdf();
        }}
        onMoveKanji={handleMoveChar}
        onRemoveKanji={handleRemoveChar}
      />

      {/* Quick HTML/SVG Zoom Preview Modal */}
      <QuickZoomPreviewModal
        open={quickPreviewPage !== null && selectedEntries.length > 0}
        entries={selectedEntries}
        options={options}
        strokesByChar={strokesByChar}
        pageIndex={
          quickPreviewPage !== null
            ? Math.min(quickPreviewPage, Math.max(0, pages.length - 1))
            : 0
        }
        totalPages={pages.length}
        onChangePage={(next) => setQuickPreviewPage(next)}
        onClose={() => setQuickPreviewPage(null)}
        onOpenPdfPreview={() => {
          setQuickPreviewPage(null);
          openFullPdfPreview();
        }}
        onPrint={() => {
          void handlePrint();
        }}
        onDownloadPdf={() => {
          void handleDownloadPdf();
        }}
      />

      {/* Full-Screen Interactive PDF Preview Modal */}
      <PdfPreviewModal
        open={pdfModal.open}
        entries={pdfModal.entries}
        options={pdfModal.options}
        strokesByChar={strokesByChar}
        label={pdfModal.label}
        onClose={() => setPdfModal((prev) => ({ ...prev, open: false }))}
        onSwitchToInspect={() => {
          setPdfModal((prev) => ({ ...prev, open: false }));
          setQuickPreviewPage(safePageIndex);
        }}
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
