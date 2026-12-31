import type { MouseEvent } from 'react';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import {
  PRACTICE_SHEET_COLORS as C,
  type GridStyle,
  type PracticeSheetOptions,
} from '@/types/sheet';
import {
  getSheetLayoutMetrics,
  paginatePracticeSheet,
} from '@/utils/paginatePracticeSheet';
import { cn } from '@/utils/cn';

interface PracticeCellProps {
  character?: string;
  strokeData?: KanjiStrokeData | null;
  gridStyle: GridStyle;
  isModel?: boolean;
  isTrace?: boolean;
  standalone?: boolean;
}

function PracticeCell({
  character,
  strokeData,
  gridStyle,
  isModel = false,
  isTrace = false,
  standalone = false,
}: PracticeCellProps) {
  const showKanjiVG = (isModel || isTrace) && Boolean(strokeData?.paths.length);
  const showFallbackText =
    (isModel || isTrace) && !strokeData?.paths.length && Boolean(character);

  return (
    <div
      className="relative aspect-square w-full overflow-hidden"
      style={{
        backgroundColor: C.paper,
        borderColor: C.border,
        borderStyle: 'solid',
        borderWidth: standalone ? '0.9px' : '0 0.9px 0.9px 0',
      }}
    >
      {gridStyle === 'crosshair' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <g
            stroke={C.guide}
            strokeWidth="0.9"
            strokeDasharray="4 3"
            strokeDashoffset="2"
          >
            <line x1="50" y1="50" x2="50" y2="0" />
            <line x1="50" y1="50" x2="50" y2="100" />
            <line x1="50" y1="50" x2="0" y2="50" />
            <line x1="50" y1="50" x2="100" y2="50" />
          </g>
        </svg>
      )}

      {gridStyle === 'line' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <g stroke={C.guide} strokeWidth="0.75">
            <line x1="50" y1="0" x2="50" y2="100" />
            <line x1="0" y1="50" x2="100" y2="50" />
          </g>
        </svg>
      )}

      {gridStyle === 'dotted' && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <g fill={C.guide}>
            <circle cx="50" cy="50" r="0.85" />
            {[5, 10, 15, 20, 25, 30, 35, 40, 45].map((offset) => (
              <g key={`dot-${offset}`}>
                <circle cx="50" cy={50 - offset} r="0.85" />
                <circle cx="50" cy={50 + offset} r="0.85" />
                <circle cx={50 - offset} cy="50" r="0.85" />
                <circle cx={50 + offset} cy="50" r="0.85" />
              </g>
            ))}
          </g>
        </svg>
      )}

      {showKanjiVG && strokeData && (
        <svg
          viewBox="0 0 109 109"
          className="absolute inset-0 w-full h-full p-[8%] pointer-events-none"
          aria-hidden="true"
        >
          <g
            fill="none"
            stroke={C.ink}
            strokeOpacity={isModel ? '1' : '0.2'}
            strokeWidth="5.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {strokeData.paths.map((s) => (
              <path key={`${isModel ? 'model' : 'trace'}-${s.id}`} d={s.d} />
            ))}
          </g>
        </svg>
      )}

      {showFallbackText && character && (
        <svg
          viewBox="0 0 109 109"
          className="absolute inset-0 w-full h-full p-[8%] pointer-events-none select-none"
          aria-hidden="true"
        >
          <text
            x="54.5"
            y="56.5"
            textAnchor="middle"
            dominantBaseline="central"
            fill={isModel ? C.ink : C.trace}
            fontSize="96"
            className="font-kanji"
          >
            {character}
          </text>
        </svg>
      )}
    </div>
  );
}

interface PrintablePracticeSheetProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  activePageIndex: number;
  showAllPages?: boolean;
  onSheetContextMenu?: (
    e: MouseEvent<HTMLElement>,
    pageIndex: number,
    entry?: KanjiEntry
  ) => void;
  printRootId?: string;
}

export function PrintablePracticeSheet({
  entries,
  options,
  strokesByChar,
  activePageIndex,
  showAllPages = false,
  onSheetContextMenu,
  printRootId = 'practice-sheet-print-root',
}: PrintablePracticeSheetProps) {
  const metrics = getSheetLayoutMetrics(options);
  const pages = paginatePracticeSheet(entries, options);
  const safeActiveIndex =
    pages.length === 0 ? 0 : Math.min(activePageIndex, pages.length - 1);

  return (
    <div id={printRootId} className="flex flex-col items-center gap-8 w-full">
      {pages.map((page) => {
        const isActive = page.pageIndex === safeActiveIndex;
        const shouldShow = showAllPages || isActive;

        return (
          <article
            key={`sheet-page-${page.pageIndex}`}
            onContextMenu={(e) => {
              if (!onSheetContextMenu) return;
              e.preventDefault();
              onSheetContextMenu(e, page.pageIndex, undefined);
            }}
            className={cn(
              'practice-sheet-page w-full bg-white text-[#1F1D1B] shadow-[0_8px_32px_-8px_rgba(29,28,26,0.14)] border border-[#DDD9CE] rounded-[2px] overflow-hidden flex-col justify-between select-none transition-shadow',
              onSheetContextMenu && 'cursor-context-menu',
              shouldShow ? 'flex' : 'hidden print:flex'
            )}
            style={{
              aspectRatio: `${metrics.widthMm} / ${metrics.heightMm}`,
              padding: `${(metrics.marginTop / metrics.heightMm) * 100}% ${(metrics.marginX / metrics.widthMm) * 100}% ${(metrics.marginBottom / metrics.heightMm) * 100}%`,
            }}
          >
            <div className="flex flex-col min-h-0 flex-1">
              {page.isFirstPage && (
                <header
                  className="flex items-center justify-between gap-4 pb-2.5 mb-3 shrink-0"
                  style={{ borderBottom: `1.5px solid ${C.ink}` }}
                >
                  <h2
                    className="font-heading font-bold tracking-tight leading-none truncate"
                    style={{
                      color: C.ink,
                      fontSize: 'clamp(0.95rem, 1.55vw, 1.35rem)',
                    }}
                  >
                    {options.title.trim() || 'Kanji Practice Sheet'}
                  </h2>
                  {options.showNameDate && (
                    <div
                      className="flex flex-col gap-1.5 shrink-0 font-body"
                      style={{
                        color: C.muted,
                        fontSize: 'clamp(0.55rem, 0.72vw, 0.72rem)',
                      }}
                    >
                      <span className="flex items-end gap-2 whitespace-nowrap">
                        <span className="w-9 text-left shrink-0">Name:</span>
                        <span
                          className="inline-block w-36 sm:w-44"
                          style={{ borderBottom: `0.9px solid ${C.border}` }}
                        />
                      </span>
                      <span className="flex items-end gap-2 whitespace-nowrap">
                        <span className="w-9 text-left shrink-0">Date:</span>
                        <span
                          className="inline-block w-36 sm:w-44"
                          style={{ borderBottom: `0.9px solid ${C.border}` }}
                        />
                      </span>
                    </div>
                  )}
                </header>
              )}

              <div className="flex flex-col gap-4 flex-1">
                {page.entries.map((entry) => {
                  const strokeData = strokesByChar[entry.character] ?? null;

                  return (
                    <section
                      key={`sheet-entry-${entry.character}`}
                      onContextMenu={(e) => {
                        if (!onSheetContextMenu) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onSheetContextMenu(e, page.pageIndex, entry);
                      }}
                      className="break-inside-avoid flex flex-col gap-1.5 rounded-sm transition-colors hover:bg-[#FAF8F3]/70 -mx-1 px-1 py-0.5 print:hover:bg-transparent print:m-0 print:p-0"
                    >
                      {/* 1. Model Kanji (unboxed, no grid line) + formatted details */}
                      <div className="flex items-center gap-3.5">
                        <div className="w-[12.5%] aspect-square shrink-0 relative flex items-center justify-center">
                          {(strokeData?.paths.length ?? 0) > 0 && strokeData ? (
                            <svg
                              viewBox="0 0 109 109"
                              className="w-full h-full p-[6%] pointer-events-none"
                              aria-hidden="true"
                            >
                              <g
                                fill="none"
                                stroke={C.ink}
                                strokeWidth="5.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                {strokeData.paths.map((s) => (
                                  <path key={`header-${s.id}`} d={s.d} />
                                ))}
                              </g>
                            </svg>
                          ) : (
                            <svg
                              viewBox="0 0 109 109"
                              className="w-full h-full p-[6%] pointer-events-none select-none"
                              aria-hidden="true"
                            >
                              <text
                                x="54.5"
                                y="56.5"
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill={C.ink}
                                fontSize="96"
                                className="font-kanji"
                              >
                                {entry.character}
                              </text>
                            </svg>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
                          <div className="flex items-baseline justify-between gap-3 min-w-0">
                            <h3
                              className="font-heading font-bold leading-snug truncate min-w-0"
                              style={{
                                color: C.ink,
                                fontSize: 'clamp(0.85rem, 1.3vw, 1.15rem)',
                              }}
                            >
                              {entry.meanings.slice(0, 4).join(', ')}
                            </h3>
                            <span
                              className="font-body tabular-nums whitespace-nowrap shrink-0"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.5rem, 0.72vw, 0.7rem)',
                              }}
                            >
                              {entry.jlptLevel
                                ? `${entry.strokeCount} ${entry.strokeCount === 1 ? 'stroke' : 'strokes'} · JLPT ${entry.jlptLevel}`
                                : `${entry.strokeCount} ${entry.strokeCount === 1 ? 'stroke' : 'strokes'}`}
                            </span>
                          </div>
                          {options.showReadings && entry.onyomi.length > 0 && (
                            <p
                              className="font-body flex items-baseline gap-2.5 min-w-0 leading-snug"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.5rem, 0.72vw, 0.7rem)',
                              }}
                            >
                              <span className="shrink-0">音</span>
                              <span className="truncate">
                                {entry.onyomi.slice(0, 4).join('、')}
                              </span>
                            </p>
                          )}
                          {options.showReadings && entry.kunyomi.length > 0 && (
                            <p
                              className="font-body flex items-baseline gap-2.5 min-w-0 leading-snug"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.5rem, 0.72vw, 0.7rem)',
                              }}
                            >
                              <span className="shrink-0">訓</span>
                              <span className="truncate">
                                {entry.kunyomi.slice(0, 4).join('、')}
                              </span>
                            </p>
                          )}
                          {options.showExampleWord && entry.words[0] && (
                            <p
                              className="font-body flex items-baseline gap-2.5 min-w-0 leading-snug"
                              style={{
                                color: C.muted,
                                fontSize: 'clamp(0.5rem, 0.72vw, 0.7rem)',
                              }}
                            >
                              <span className="shrink-0">例</span>
                              <span className="shrink-0 whitespace-nowrap">
                                {`${entry.words[0].word} (${entry.words[0].reading})`}
                              </span>
                              {entry.words[0].meanings[0] && (
                                <span className="truncate">
                                  {entry.words[0].meanings[0]}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 2. Step-by-step KanjiVG Stroke Order Strip */}
                      {options.showStrokeOrder &&
                        (strokeData?.paths.length ?? 0) > 0 &&
                        strokeData && (
                          <div className="flex flex-wrap gap-[3px]">
                            {strokeData.paths.map((stroke, stepIdx) => (
                              <div
                                key={`step-${entry.character}-${stroke.id}`}
                                className="w-[4.8%] aspect-square bg-white"
                                style={{
                                  border: `0.7px solid ${C.lightBorder}`,
                                }}
                              >
                                <svg
                                  viewBox="0 0 109 109"
                                  className="w-full h-full p-[8%]"
                                  aria-hidden="true"
                                >
                                  <g
                                    fill="none"
                                    strokeWidth="5.8"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    {strokeData.paths
                                      .slice(0, stepIdx + 1)
                                      .map((p, idx) => (
                                        <path
                                          key={`step-path-${p.id}`}
                                          d={p.d}
                                          stroke={
                                            idx === stepIdx ? C.vermilion : C.ink
                                          }
                                        />
                                      ))}
                                  </g>
                                </svg>
                              </div>
                            ))}
                          </div>
                        )}

                      {/* 3. Practice Grid */}
                      <div
                        className="grid gap-0"
                        style={{
                          gridTemplateColumns: `repeat(${options.boxesPerRow}, minmax(0, 1fr))`,
                          borderColor: C.border,
                          borderStyle: 'solid',
                          borderWidth: '0.9px 0 0 0.9px',
                        }}
                      >
                        {Array.from({ length: options.rowsPerKanji }).flatMap(
                          (_, rIdx) =>
                            Array.from({ length: options.boxesPerRow }).map(
                              (__, cIdx) => (
                                <PracticeCell
                                  key={`cell-${entry.character}-${rIdx}-${cIdx}`}
                                  character={entry.character}
                                  strokeData={strokeData}
                                  gridStyle={options.gridStyle}
                                  isModel={rIdx === 0 && cIdx === 0}
                                  isTrace={
                                    rIdx === 0 &&
                                    cIdx > 0 &&
                                    (options.traceGuide === 'row' ||
                                      (options.traceGuide === '3' && cIdx <= 3))
                                  }
                                />
                              )
                            )
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>

            <footer
              className="flex items-center justify-between pt-1.5 mt-2 shrink-0 font-body"
              style={{
                borderTop: `0.7px solid ${C.lightBorder}`,
                color: C.subtle,
                fontSize: 'clamp(0.48rem, 0.62vw, 0.6rem)',
              }}
            >
              <span>Kanji Grid Practice Sheet</span>
              <span className="tabular-nums">
                Page {page.pageIndex + 1} of {pages.length}
              </span>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
