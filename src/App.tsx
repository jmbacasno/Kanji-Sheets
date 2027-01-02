import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { Menu } from 'lucide-react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  MAX_KANJI_PER_SHEET,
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
import { PreviewDesk } from '@/components/PreviewDesk';
import {
  SheetContextMenu,
  type SheetContextMenuState,
} from '@/components/SheetContextMenu';
import { QuickZoomPreviewModal } from '@/components/QuickZoomPreviewModal';
import { cn } from '@/utils/cn';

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
      ? saved.selectedChars.slice(0, MAX_KANJI_PER_SHEET)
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

  const [resetPageTick, setResetPageTick] = useState(0);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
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

  // Debounce persisting current selection and title in localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveLastSession({ selectedChars, title: options.title });
    }, 250);
    return () => window.clearTimeout(timer);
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

  const deferredOptions = useDeferredValue(options);
  const deferredEntries = useDeferredValue(selectedEntries);

  const pages = useMemo(
    () => paginatePracticeSheet(deferredEntries, deferredOptions),
    [deferredEntries, deferredOptions]
  );

  const handleToggleChar = useCallback(
    (character: string) => {
      let hitLimit = false;
      setSelectedChars((prev) => {
        if (prev.includes(character)) {
          return prev.filter((c) => c !== character);
        }
        if (prev.length >= MAX_KANJI_PER_SHEET) {
          hitLimit = true;
          return prev;
        }
        return [...prev, character];
      });
      if (hitLimit) {
        showToast(`Maximum ${MAX_KANJI_PER_SHEET} kanji per sheet.`);
      }
    },
    [showToast]
  );

  const handleAddChars = useCallback(
    (characters: string[]) => {
      let addedCount = 0;
      let hitLimit = false;
      setSelectedChars((prev) => {
        const remaining = MAX_KANJI_PER_SHEET - prev.length;
        if (remaining <= 0) {
          hitLimit = true;
          return prev;
        }
        const seen = new Set(prev);
        const added: string[] = [];
        for (const ch of characters) {
          if (!seen.has(ch)) {
            if (added.length >= remaining) {
              hitLimit = true;
              break;
            }
            seen.add(ch);
            added.push(ch);
          }
        }
        addedCount = added.length;
        return added.length > 0 ? [...prev, ...added] : prev;
      });
      if (addedCount > 0 && hitLimit) {
        showToast(
          `Added ${addedCount} kanji (limit of ${MAX_KANJI_PER_SHEET} reached).`
        );
      } else if (addedCount > 0) {
        showToast(`Added ${addedCount} kanji to sheet.`);
      } else if (hitLimit) {
        showToast(`Maximum ${MAX_KANJI_PER_SHEET} kanji per sheet.`);
      }
    },
    [showToast]
  );

  const handleReplaceChars = useCallback(
    (characters: string[]) => {
      const capped = characters.slice(0, MAX_KANJI_PER_SHEET);
      setSelectedChars(capped);
      setResetPageTick((t) => t + 1);
      if (characters.length > MAX_KANJI_PER_SHEET) {
        showToast(`Loaded first ${MAX_KANJI_PER_SHEET} kanji (sheet limit).`);
      } else {
        showToast(`Loaded ${capped.length} kanji.`);
      }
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
    setResetPageTick((t) => t + 1);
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
      const capped = preset.kanji.slice(0, MAX_KANJI_PER_SHEET);
      setSelectedChars(capped);
      setOptions({ ...DEFAULT_PRACTICE_SHEET_OPTIONS, ...preset.options });
      setResetPageTick((t) => t + 1);
      if (preset.kanji.length > MAX_KANJI_PER_SHEET) {
        showToast(
          `Loaded "${preset.name}" (first ${MAX_KANJI_PER_SHEET} kanji).`
        );
      } else {
        showToast(`Loaded "${preset.name}".`);
      }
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

  const printCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      printCleanupRef.current?.();
      printCleanupRef.current = null;
    };
  }, []);

  const paperDim = PAPER_DIMENSIONS[options.paperSize];

  const handlePrint = useCallback(
    (customTitle?: string) => {
      if (selectedEntries.length === 0 && !focusEntry) return;
      printCleanupRef.current?.();

      const previousTitle = document.title;
      const nextTitle = (customTitle || options.title).trim();
      if (nextTitle) {
        document.title = nextTitle;
      }

      const restoreTitle = () => {
        document.title = previousTitle;
      };
      const titleTimer = window.setTimeout(restoreTitle, 1000);

      const handleAfterPrint = () => {
        cleanup();
      };

      const cleanup = () => {
        window.clearTimeout(titleTimer);
        restoreTitle();
        window.removeEventListener('afterprint', handleAfterPrint);
        if (printCleanupRef.current === cleanup) {
          printCleanupRef.current = null;
        }
      };

      printCleanupRef.current = cleanup;
      window.addEventListener('afterprint', handleAfterPrint, { once: true });
      window.print();
    },
    [selectedEntries.length, focusEntry, options.title]
  );

  const handlePrintDefault = useCallback(() => {
    handlePrint();
  }, [handlePrint]);

  const focusOptions = useMemo(
    () =>
      focusEntry
        ? {
            ...options,
            title: `${focusEntry.character} Practice Sheet`,
            rowsPerKanji: 3 as const,
          }
        : options,
    [focusEntry, options]
  );

  const handleLoadStarter = useCallback(() => {
    handleReplaceChars(STARTER_KANJI);
  }, [handleReplaceChars]);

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

  return (
    <div className="fixed inset-0 flex flex-col bg-surface text-on-surface overflow-hidden print:static print:inset-auto print:block print:h-auto print:min-h-0 print:overflow-visible print:bg-white">
      <style>{`@media print { @page { size: ${paperDim.cssSize}; margin: 0; } }`}</style>

      {/* Mobile Top Bar (hidden on desktop; app name lives in SidePanel) */}
      <header className="lg:hidden print:hidden h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] shrink-0 border-b border-outline bg-surface-low px-4 flex items-center justify-between gap-4 z-30">
        <span className="font-display text-lg font-bold tracking-tight text-on-surface whitespace-nowrap shrink-0">
          Kanji Sheet
        </span>

        <button
          type="button"
          onClick={() => setMobilePanelOpen(true)}
          aria-label="Open kanji panel"
          title="Kanji"
          className="h-9 w-9 rounded-lg hover:bg-surface-high text-on-surface inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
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

        {/* Right Side: Interactive Sheet Preview Desk */}
        <PreviewDesk
          entries={deferredEntries}
          options={deferredOptions}
          strokesByChar={strokesByChar}
          pageCount={pages.length}
          resetPageTick={resetPageTick}
          onSheetContextMenu={handleSheetContextMenu}
          onPrint={handlePrintDefault}
          onLoadStarter={handleLoadStarter}
        />
      </div>

      {/* Right-Click Context Menu */}
      <SheetContextMenu
        menu={contextMenu}
        entryIndex={contextEntryIndex}
        totalEntries={selectedChars.length}
        onClose={() => setContextMenu(null)}
        onPreviewSingleSheet={handleOpenFocusSheet}
        onPrint={handlePrintDefault}
        onMoveKanji={handleMoveChar}
        onRemoveKanji={handleRemoveChar}
      />

      {/* Single-Kanji Focus Sheet Modal */}
      <QuickZoomPreviewModal
        open={focusEntry !== null}
        entries={focusEntry ? [focusEntry] : []}
        options={focusOptions}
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
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-on-surface text-surface-low px-4 py-2.5 text-xs font-medium shadow-lg animate-menu-in print:hidden"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
