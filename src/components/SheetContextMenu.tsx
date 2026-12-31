import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  FileSearch,
  Maximize2,
  Printer,
  Trash2,
} from 'lucide-react';
import type { KanjiEntry } from '@/types/kanji';

export interface SheetContextMenuState {
  x: number;
  y: number;
  pageIndex: number;
  entry?: KanjiEntry;
}

interface SheetContextMenuProps {
  menu: SheetContextMenuState | null;
  entryIndex: number;
  totalEntries: number;
  onClose: () => void;
  onPreviewFullPdf: () => void;
  onPreviewSinglePdf: (entry: KanjiEntry) => void;
  onQuickZoomPreview: (pageIndex: number) => void;
  onPrint: () => void;
  onDownloadPdf: () => void;
  onMoveKanji: (index: number, direction: -1 | 1) => void;
  onRemoveKanji: (character: string) => void;
}

export function SheetContextMenu({
  menu,
  entryIndex,
  totalEntries,
  onClose,
  onPreviewFullPdf,
  onPreviewSinglePdf,
  onQuickZoomPreview,
  onPrint,
  onDownloadPdf,
  onMoveKanji,
  onRemoveKanji,
}: SheetContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });

  useLayoutEffect(() => {
    if (!menu) return;
    const el = menuRef.current;
    const width = el?.offsetWidth ?? 240;
    const height = el?.offsetHeight ?? 260;
    const margin = 12;

    const left = Math.min(
      Math.max(margin, menu.x),
      window.innerWidth - width - margin
    );
    const top = Math.min(
      Math.max(margin, menu.y),
      window.innerHeight - height - margin
    );
    setCoords({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleScroll = () => onClose();

    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClick);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClick);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', onClose);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const targetEntry = menu.entry;
  const canMoveUp = targetEntry && entryIndex > 0;
  const canMoveDown = targetEntry && entryIndex >= 0 && entryIndex < totalEntries - 1;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Practice sheet preview menu"
      style={{ left: coords.left, top: coords.top }}
      className="fixed z-50 w-60 rounded-lg border border-border bg-panel p-1.5 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.22)] animate-menu-in print:hidden"
    >
      {targetEntry && (
        <div className="px-2.5 py-1.5 mb-1 border-b border-border flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-kanji text-base font-medium text-foreground">
              {targetEntry.character}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {targetEntry.meanings[0] ?? ''}
            </span>
          </div>
          <span className="text-[11px] tabular-nums text-muted-foreground shrink-0">
            {targetEntry.strokeCount}s
          </span>
        </div>
      )}

      <div className="space-y-0.5">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onPreviewFullPdf();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
        >
          <Eye className="w-3.5 h-3.5 text-[#A92F25] shrink-0" aria-hidden="true" />
          <span>Preview full sheet (PDF)</span>
        </button>

        {targetEntry && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onPreviewSinglePdf(targetEntry);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
          >
            <FileSearch className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
            <span>Preview {targetEntry.character} only (PDF)</span>
          </button>
        )}

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onQuickZoomPreview(menu.pageIndex);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
        >
          <Maximize2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>Inspect page {menu.pageIndex + 1}</span>
        </button>
      </div>

      <div className="my-1.5 h-px bg-border" />

      <div className="space-y-0.5">
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onPrint();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
        >
          <Printer className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>Print sheet</span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onDownloadPdf();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer text-left"
        >
          <Download className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
          <span>Download PDF</span>
        </button>
      </div>

      {targetEntry && (
        <>
          <div className="my-1.5 h-px bg-border" />
          <div className="space-y-0.5">
            <button
              type="button"
              role="menuitem"
              disabled={!canMoveUp}
              onClick={() => {
                onClose();
                if (entryIndex > 0) onMoveKanji(entryIndex, -1);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default text-left"
            >
              <ArrowUp className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>Move earlier</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={!canMoveDown}
              onClick={() => {
                onClose();
                if (entryIndex < totalEntries - 1) onMoveKanji(entryIndex, 1);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-foreground hover:bg-muted disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-default text-left"
            >
              <ArrowDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
              <span>Move later</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onClose();
                onRemoveKanji(targetEntry.character);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-[#A92F25] dark:text-[#E56A5E] hover:bg-[#A92F25]/10 transition-colors cursor-pointer text-left"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Remove {targetEntry.character}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
