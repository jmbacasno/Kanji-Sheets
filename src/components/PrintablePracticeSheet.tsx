import { memo, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';
import type { PracticeSheetOptions } from '@/types/sheet';
import {
  SHEET_STYLE_MM as S,
  buildPracticeSheetBlueprint,
  mmToPx,
  type PracticeSheetBlueprint,
} from '@/utils/practiceSheetBlueprint';
import { cn } from '@/utils/cn';

const C = S.colors;

const GuideLinesSvg = memo(function GuideLinesSvg({
  guide,
}: {
  guide: PracticeSheetBlueprint['guide'];
}) {
  if (guide.lines.length === 0 && guide.dots.length === 0) return null;

  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      {guide.lines.length > 0 && (
        <g stroke={C.guide} strokeWidth={guide.strokeWidth}>
          {guide.lines.map((line, i) => (
            <line
              key={`gl-${i}`}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
            />
          ))}
        </g>
      )}
      {guide.dots.length > 0 && (
        <g fill={C.guide}>
          {guide.dots.map((dot, i) => (
            <circle key={`gd-${i}`} cx={dot.cx} cy={dot.cy} r={dot.r} />
          ))}
        </g>
      )}
    </svg>
  );
});

interface PracticeCellProps {
  sizePx: number;
  borderPx: number;
  character: string;
  strokeData?: KanjiStrokeData | null;
  guide: PracticeSheetBlueprint['guide'];
  isModel: boolean;
  isTrace: boolean;
}

const PracticeCell = memo(function PracticeCell({
  sizePx,
  borderPx,
  character,
  strokeData,
  guide,
  isModel,
  isTrace,
}: PracticeCellProps) {
  const showKanjiVG = (isModel || isTrace) && Boolean(strokeData?.paths.length);
  const showFallbackText =
    (isModel || isTrace) && !strokeData?.paths.length && Boolean(character);
  const padPx = sizePx * S.grid.cellPadRatio;
  const innerPx = sizePx * (1 - S.grid.cellPadRatio * 2);

  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{
        width: sizePx,
        height: sizePx,
        backgroundColor: C.paper,
        borderColor: C.border,
        borderStyle: 'solid',
        borderWidth: `0 ${borderPx}px ${borderPx}px 0`,
      }}
    >
      <GuideLinesSvg guide={guide} />

      {showKanjiVG && strokeData && (
        <div
          className="absolute pointer-events-none"
          style={{
            top: padPx,
            left: padPx,
            width: innerPx,
            height: innerPx,
          }}
        >
          <svg viewBox="0 0 109 109" className="w-full h-full" aria-hidden="true">
            <g
              fill="none"
              stroke={C.ink}
              strokeOpacity={isModel ? 1 : S.grid.traceOpacity}
              strokeWidth={S.grid.kanjiStrokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {strokeData.paths.map((s) => (
                <path key={`${isModel ? 'm' : 't'}-${s.id}`} d={s.d} />
              ))}
            </g>
          </svg>
        </div>
      )}

      {showFallbackText && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <span
            className="font-kanji leading-none"
            style={{
              fontSize: innerPx * S.grid.fallbackFontScale,
              color: isModel ? C.ink : C.trace,
            }}
          >
            {character}
          </span>
        </div>
      )}
    </div>
  );
});

interface SheetEntrySectionProps {
  item: PracticeSheetBlueprint['pages'][number]['entries'][number];
  pageIndex: number;
  strokeData: KanjiStrokeData | null;
  guide: PracticeSheetBlueprint['guide'];
  showStrokeOrder: boolean;
  headerBoxPx: number;
  strokeBoxPx: number;
  strokeGapPx: number;
  cellSizePx: number;
  borderPx: number;
  tableWidthPx: number;
  rowSignature: string;
  onSheetContextMenu?: (
    e: MouseEvent<HTMLElement>,
    pageIndex: number,
    entry?: KanjiEntry
  ) => void;
}

const SheetEntrySection = memo(
  function SheetEntrySection({
    item,
    pageIndex,
    strokeData,
    guide,
    showStrokeOrder,
    headerBoxPx,
    strokeBoxPx,
    strokeGapPx,
    cellSizePx,
    borderPx,
    tableWidthPx,
    onSheetContextMenu,
  }: SheetEntrySectionProps) {
    const { entry } = item;
    const hasStrokes = Boolean(strokeData?.paths.length);

    return (
      <section
        onContextMenu={(e) => {
          if (!onSheetContextMenu) return;
          e.preventDefault();
          e.stopPropagation();
          onSheetContextMenu(e, pageIndex, entry);
        }}
        className="break-inside-avoid flex flex-col rounded-sm hover:bg-[#FAF8F3]/70 print:hover:bg-transparent"
        style={{ gap: mmToPx(S.entry.sectionGapMm) }}
      >
        {/* 1. Unboxed header kanji + formatted details */}
        <div
          className="flex items-center"
          style={{ gap: mmToPx(S.entry.headerGapMm) }}
        >
          <div
            className="shrink-0 flex items-center justify-center"
            style={{
              width: headerBoxPx,
              height: headerBoxPx,
              padding: headerBoxPx * S.entry.headerKanjiPadRatio,
            }}
          >
            {hasStrokes && strokeData ? (
              <svg
                viewBox="0 0 109 109"
                className="w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <g
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={S.grid.kanjiStrokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {strokeData.paths.map((s) => (
                    <path key={`hdr-${s.id}`} d={s.d} />
                  ))}
                </g>
              </svg>
            ) : (
              <span
                className="font-kanji leading-none"
                style={{
                  fontSize:
                    headerBoxPx *
                    (1 - S.entry.headerKanjiPadRatio * 2) *
                    S.grid.fallbackFontScale,
                  color: C.ink,
                }}
              >
                {entry.character}
              </span>
            )}
          </div>

          <div
            className="min-w-0 flex-1 flex flex-col justify-center"
            style={{ gap: mmToPx(S.entry.metaGapMm) }}
          >
            <div
              className="flex items-end justify-between min-w-0"
              style={{ gap: mmToPx(S.entry.meaningMetaGapMm) }}
            >
              <h3
                className="font-bold min-w-0 flex-1"
                style={{
                  fontFamily: `'${S.fonts.heading}', serif`,
                  fontSize: mmToPx(S.entry.meaningSizeMm),
                  lineHeight: S.entry.meaningLineHeight,
                  color: C.ink,
                }}
              >
                {item.meaningsText}
              </h3>
              <span
                className="tabular-nums whitespace-nowrap shrink-0 text-right"
                style={{
                  fontSize: mmToPx(S.entry.readingSizeMm),
                  lineHeight: S.entry.readingLineHeight,
                  color: C.muted,
                }}
              >
                {item.metaText}
              </span>
            </div>

            {item.onyomiText && (
              <div
                className="flex items-start min-w-0"
                style={{
                  gap: mmToPx(S.entry.labelDetailGapMm),
                  fontSize: mmToPx(S.entry.readingSizeMm),
                  lineHeight: S.entry.readingLineHeight,
                  color: C.muted,
                }}
              >
                <span className="shrink-0">音</span>
                <span className="min-w-0">{item.onyomiText}</span>
              </div>
            )}

            {item.kunyomiText && (
              <div
                className="flex items-start min-w-0"
                style={{
                  gap: mmToPx(S.entry.labelDetailGapMm),
                  fontSize: mmToPx(S.entry.readingSizeMm),
                  lineHeight: S.entry.readingLineHeight,
                  color: C.muted,
                }}
              >
                <span className="shrink-0">訓</span>
                <span className="min-w-0">{item.kunyomiText}</span>
              </div>
            )}

            {item.exampleWordText && (
              <div
                className="flex items-start min-w-0"
                style={{
                  gap: mmToPx(S.entry.labelDetailGapMm),
                  fontSize: mmToPx(S.entry.readingSizeMm),
                  lineHeight: S.entry.readingLineHeight,
                  color: C.muted,
                }}
              >
                <span className="shrink-0">例</span>
                <span className="shrink-0">{item.exampleWordText}</span>
                {item.exampleMeaningText && (
                  <span className="min-w-0">{item.exampleMeaningText}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 2. Step-by-step KanjiVG Stroke Order Strip */}
        {showStrokeOrder && hasStrokes && strokeData && (
          <div className="flex flex-wrap" style={{ gap: strokeGapPx }}>
            {strokeData.paths.map((stroke, stepIdx) => (
              <div
                key={`step-${entry.character}-${stroke.id}`}
                className="bg-white box-border"
                style={{
                  width: strokeBoxPx,
                  height: strokeBoxPx,
                  padding: strokeBoxPx * S.strokeStrip.padRatio,
                  border: `${mmToPx(S.strokeStrip.borderWidthMm)}px solid ${C.lightBorder}`,
                }}
              >
                <svg
                  viewBox="0 0 109 109"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <g
                    fill="none"
                    strokeWidth={S.strokeStrip.svgStrokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {strokeData.paths.slice(0, stepIdx + 1).map((p, idx) => (
                      <path
                        key={`step-path-${p.id}`}
                        d={p.d}
                        stroke={idx === stepIdx ? C.vermilion : C.ink}
                      />
                    ))}
                  </g>
                </svg>
              </div>
            ))}
          </div>
        )}

        {/* 3. Unified Practice Grid */}
        <div
          className="box-content"
          style={{
            width: tableWidthPx,
            borderColor: C.border,
            borderStyle: 'solid',
            borderWidth: `${borderPx}px 0 0 ${borderPx}px`,
          }}
        >
          {item.rows.map((row, rIdx) => (
            <div key={`row-${entry.character}-${rIdx}`} className="flex">
              {row.map((cell) => (
                <PracticeCell
                  key={cell.key}
                  sizePx={cellSizePx}
                  borderPx={borderPx}
                  character={entry.character}
                  strokeData={strokeData}
                  guide={guide}
                  isModel={cell.isModel}
                  isTrace={cell.isTrace}
                />
              ))}
            </div>
          ))}
        </div>
      </section>
    );
  },
  (prev, next) =>
    prev.item.entry.character === next.item.entry.character &&
    prev.pageIndex === next.pageIndex &&
    prev.strokeData === next.strokeData &&
    prev.showStrokeOrder === next.showStrokeOrder &&
    prev.rowSignature === next.rowSignature &&
    prev.headerBoxPx === next.headerBoxPx &&
    prev.strokeBoxPx === next.strokeBoxPx &&
    prev.strokeGapPx === next.strokeGapPx &&
    prev.cellSizePx === next.cellSizePx &&
    prev.borderPx === next.borderPx &&
    prev.tableWidthPx === next.tableWidthPx &&
    prev.onSheetContextMenu === next.onSheetContextMenu &&
    prev.item.meaningsText === next.item.meaningsText &&
    prev.item.metaText === next.item.metaText &&
    prev.item.onyomiText === next.item.onyomiText &&
    prev.item.kunyomiText === next.item.kunyomiText &&
    prev.item.exampleWordText === next.item.exampleWordText &&
    prev.item.exampleMeaningText === next.item.exampleMeaningText
);

interface PrintablePracticeSheetProps {
  entries: KanjiEntry[];
  options: PracticeSheetOptions;
  strokesByChar: Record<string, KanjiStrokeData>;
  activePageIndex?: number;
  showAllPages?: boolean;
  /** Optional fixed scale ratio (e.g. 0.75, 1, 1.25). Omit to auto-fit container width. */
  zoomScale?: number;
  /** Called with the computed auto-fit ratio (0..1) whenever container size changes in fit mode. */
  onFitScaleChange?: (scale: number) => void;
  onSheetContextMenu?: (
    e: MouseEvent<HTMLElement>,
    pageIndex: number,
    entry?: KanjiEntry
  ) => void;
  printRootId?: string;
  /** Optional center page index for lazy screen rendering; far-off pages render as lightweight frames. */
  renderCenterIndex?: number;
  /** Number of neighbor pages on each side of renderCenterIndex to mount fully. Defaults to 2. */
  renderRadius?: number;
  /** Forces every page to render immediately (used right before window.print()). */
  forceRenderAll?: boolean;
}

export const PrintablePracticeSheet = memo(function PrintablePracticeSheet({
  entries,
  options,
  strokesByChar,
  activePageIndex = 0,
  showAllPages = false,
  zoomScale,
  onFitScaleChange,
  onSheetContextMenu,
  printRootId = 'practice-sheet-print-root',
  renderCenterIndex,
  renderRadius = 2,
  forceRenderAll = false,
}: PrintablePracticeSheetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(0.88);
  const [isBrowserPrinting, setIsBrowserPrinting] = useState(false);
  const onFitScaleChangeRef = useRef(onFitScaleChange);
  const forceRenderAllRef = useRef(forceRenderAll);

  useLayoutEffect(() => {
    forceRenderAllRef.current = forceRenderAll;
  }, [forceRenderAll]);

  useEffect(() => {
    const handleBeforePrint = () => {
      if (forceRenderAllRef.current) return;
      flushSync(() => setIsBrowserPrinting(true));
    };
    const handleAfterPrint = () => {
      startTransition(() => setIsBrowserPrinting(false));
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  useEffect(() => {
    onFitScaleChangeRef.current = onFitScaleChange;
  }, [onFitScaleChange]);

  const blueprint = useMemo(
    () => buildPracticeSheetBlueprint(entries, options),
    [entries, options]
  );

  const { metrics } = blueprint;
  const pageWidthPx = mmToPx(metrics.widthMm);
  const pageHeightPx = mmToPx(metrics.heightMm);
  const borderPx = mmToPx(S.grid.borderWidthMm);
  const cellSizePx = mmToPx(metrics.cellSize);
  const headerBoxPx = mmToPx(metrics.headerKanjiBoxSize);
  const strokeBoxPx = mmToPx(metrics.strokeBoxSize);
  const strokeGapPx = mmToPx(metrics.strokeBoxGap);
  const tableWidthPx = cellSizePx * blueprint.boxesPerRow;

  useEffect(() => {
    if (zoomScale !== undefined) return;
    const node = containerRef.current;
    if (!node) return;

    const updateScale = () => {
      const available = node.clientWidth;
      if (available <= 0) return;
      const next = Math.min(1, available / pageWidthPx);
      setFitScale(next);
      onFitScaleChangeRef.current?.(next);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(node);
    return () => observer.disconnect();
  }, [zoomScale, pageWidthPx]);

  const effectiveScale = zoomScale ?? fitScale;
  const rowSignature = `${options.rowsPerKanji}|${options.boxesPerRow}|${options.gridStyle}|${options.traceGuide}|${options.showStrokeOrder ? 1 : 0}`;
  const safeActiveIndex =
    blueprint.pages.length === 0
      ? 0
      : Math.min(activePageIndex, blueprint.pages.length - 1);

  return (
    <div
      ref={containerRef}
      id={printRootId}
      className="practice-sheet-print-root flex flex-col items-center gap-8 w-full"
    >
      {blueprint.pages.map((page) => {
        const isActive = page.pageIndex === safeActiveIndex;
        const shouldShow = showAllPages || isActive;
        const renderAll = forceRenderAll || isBrowserPrinting;
        const isNearViewport =
          renderAll ||
          renderCenterIndex === undefined ||
          Math.abs(page.pageIndex - renderCenterIndex) <= renderRadius;

        return (
          <div
            key={`sheet-frame-${page.pageIndex}`}
            data-sheet-page-index={page.pageIndex}
            className={cn(
              'practice-sheet-scale-frame relative shrink-0 scroll-mt-6 overflow-hidden rounded-[2px] shadow-[0_0_0_1px_#DDD9CE,0_8px_32px_-8px_rgba(29,28,26,0.14)]',
              shouldShow ? 'block' : 'hidden print:block'
            )}
            style={{
              width: pageWidthPx * effectiveScale,
              height: pageHeightPx * effectiveScale,
            }}
          >
            {!isNearViewport ? (
              <article
                className="practice-sheet-page bg-white text-[#1F1D1B] overflow-hidden flex flex-col justify-end select-none box-border"
                style={{
                  width: pageWidthPx,
                  height: pageHeightPx,
                  transform: `scale(${effectiveScale})`,
                  transformOrigin: 'top left',
                  paddingTop: mmToPx(metrics.marginTop),
                  paddingBottom: mmToPx(metrics.marginBottom),
                  paddingLeft: mmToPx(metrics.marginX),
                  paddingRight: mmToPx(metrics.marginX),
                  fontFamily: `'${S.fonts.body}', system-ui, sans-serif`,
                }}
              >
                <footer
                  className="flex items-center justify-between shrink-0"
                  style={{
                    borderTop: `${mmToPx(S.footer.borderTopMm)}px solid ${C.lightBorder}`,
                    paddingTop: mmToPx(S.footer.paddingTopMm),
                    fontSize: mmToPx(S.footer.fontSizeMm),
                    lineHeight: S.footer.lineHeight,
                    color: C.subtle,
                  }}
                >
                  <span>{blueprint.footerBrand}</span>
                  <span className="tabular-nums">{page.pageNumberLabel}</span>
                </footer>
              </article>
            ) : (
            <article
              onContextMenu={(e) => {
                if (!onSheetContextMenu) return;
                e.preventDefault();
                onSheetContextMenu(e, page.pageIndex, undefined);
              }}
              className={cn(
                'practice-sheet-page bg-white text-[#1F1D1B] overflow-hidden flex flex-col justify-between select-none box-border',
                onSheetContextMenu && 'cursor-context-menu'
              )}
              style={{
                width: pageWidthPx,
                height: pageHeightPx,
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top left',
                paddingTop: mmToPx(metrics.marginTop),
                paddingBottom: mmToPx(metrics.marginBottom),
                paddingLeft: mmToPx(metrics.marginX),
                paddingRight: mmToPx(metrics.marginX),
                fontFamily: `'${S.fonts.body}', system-ui, sans-serif`,
              }}
            >
              <div className="flex flex-col min-h-0 flex-1">
                {page.isFirstPage && (
                  <header
                    className="flex items-center justify-between shrink-0"
                    style={{
                      borderBottom: `${mmToPx(S.header.borderBottomMm)}px solid ${C.ink}`,
                      paddingBottom: mmToPx(S.header.paddingBottomMm),
                      marginBottom: mmToPx(S.header.marginBottomMm),
                    }}
                  >
                    <h2
                      className="font-bold min-w-0 shrink break-words"
                      style={{
                        fontFamily: `'${S.fonts.heading}', serif`,
                        fontSize: mmToPx(S.header.titleSizeMm),
                        lineHeight: S.header.titleLineHeight,
                        color: C.ink,
                        maxWidth: S.header.titleMaxWidthPct,
                      }}
                    >
                      {blueprint.title}
                    </h2>

                    {blueprint.showNameDate && (
                      <div
                        className="flex flex-col shrink-0"
                        style={{
                          gap: mmToPx(S.header.fieldsGapMm),
                          fontSize: mmToPx(S.header.labelSizeMm),
                          color: C.muted,
                        }}
                      >
                        <div
                          className="flex items-end whitespace-nowrap"
                          style={{
                            gap: mmToPx(S.header.fieldGroupGapMm),
                            height: mmToPx(S.header.fieldRowHeightMm),
                          }}
                        >
                          <span
                            className="text-left shrink-0"
                            style={{
                              width: mmToPx(S.header.labelWidthMm),
                              lineHeight: S.header.labelLineHeight,
                            }}
                          >
                            Name:
                          </span>
                          <span
                            className="inline-block"
                            style={{
                              width: mmToPx(S.header.lineWidthMm),
                              borderBottom: `${mmToPx(S.header.lineBorderBottomMm)}px solid ${C.border}`,
                              marginBottom: mmToPx(S.header.lineOffsetBottomMm),
                            }}
                          />
                        </div>
                        <div
                          className="flex items-end whitespace-nowrap"
                          style={{
                            gap: mmToPx(S.header.fieldGroupGapMm),
                            height: mmToPx(S.header.fieldRowHeightMm),
                          }}
                        >
                          <span
                            className="text-left shrink-0"
                            style={{
                              width: mmToPx(S.header.labelWidthMm),
                              lineHeight: S.header.labelLineHeight,
                            }}
                          >
                            Date:
                          </span>
                          <span
                            className="inline-block"
                            style={{
                              width: mmToPx(S.header.lineWidthMm),
                              borderBottom: `${mmToPx(S.header.lineBorderBottomMm)}px solid ${C.border}`,
                              marginBottom: mmToPx(S.header.lineOffsetBottomMm),
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </header>
                )}

                <div
                  className="flex flex-col flex-1"
                  style={{ gap: mmToPx(metrics.blockGap) }}
                >
                  {page.entries.map((item) => (
                    <SheetEntrySection
                      key={`sheet-entry-${item.entry.character}`}
                      item={item}
                      pageIndex={page.pageIndex}
                      strokeData={strokesByChar[item.entry.character] ?? null}
                      guide={blueprint.guide}
                      showStrokeOrder={blueprint.showStrokeOrder}
                      headerBoxPx={headerBoxPx}
                      strokeBoxPx={strokeBoxPx}
                      strokeGapPx={strokeGapPx}
                      cellSizePx={cellSizePx}
                      borderPx={borderPx}
                      tableWidthPx={tableWidthPx}
                      rowSignature={rowSignature}
                      onSheetContextMenu={onSheetContextMenu}
                    />
                  ))}
                </div>
              </div>

              <footer
                className="flex items-center justify-between shrink-0"
                style={{
                  borderTop: `${mmToPx(S.footer.borderTopMm)}px solid ${C.lightBorder}`,
                  paddingTop: mmToPx(S.footer.paddingTopMm),
                  fontSize: mmToPx(S.footer.fontSizeMm),
                  lineHeight: S.footer.lineHeight,
                  color: C.subtle,
                }}
              >
                <span>{blueprint.footerBrand}</span>
                <span className="tabular-nums">{page.pageNumberLabel}</span>
              </footer>
            </article>
            )}
          </div>
        );
      })}
    </div>
  );
});
