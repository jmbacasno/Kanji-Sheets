import type { KanjiEntry } from '@/types/kanji';
import {
  PRACTICE_SHEET_COLORS,
  type GridStyle,
  type PracticeSheetOptions,
} from '@/types/sheet';
import {
  getSheetLayoutMetrics,
  paginatePracticeSheet,
  type SheetLayoutMetrics,
} from '@/utils/paginatePracticeSheet';

export const MM_TO_PT = 72 / 25.4;
export const MM_TO_PX = 96 / 25.4;

export const mmToPt = (mm: number): number => mm * MM_TO_PT;
export const mmToPx = (mm: number): number => mm * MM_TO_PX;

/**
 * Exact TTF binaries shared by @react-pdf/renderer and the HTML sheet preview
 * (@font-face in src/styles/global.css) so glyph widths and line-box metrics match.
 */
export const SHEET_FONT_URLS = {
  zenMaruRegular:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenmarugothic/ZenMaruGothic-Regular.ttf',
  zenMaruMedium:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenmarugothic/ZenMaruGothic-Medium.ttf',
  zenOldMinchoBold:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/zenoldmincho/ZenOldMincho-Bold.ttf',
  kleeOneRegular:
    'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/kleeone/KleeOne-Regular.ttf',
} as const;

export const SHEET_PREVIEW_FONT_STACKS = {
  heading: `'Sheet Heading TTF', 'Zen Old Mincho', serif`,
  body: `'Sheet Body TTF', 'Zen Maru Gothic', system-ui, sans-serif`,
  fallbackKanji: `'Sheet Kanji TTF', 'Klee One', 'LXGW WenKai TC', serif`,
} as const;

/**
 * Single source of truth for all practice sheet measurements (in mm),
 * typography tokens, stroke rendering constants, and SVG guide geometry.
 */
export const SHEET_STYLE_MM = {
  colors: PRACTICE_SHEET_COLORS,
  fonts: {
    heading: 'Zen Old Mincho',
    body: 'Zen Maru Gothic',
    fallbackKanji: 'Klee One',
  },
  header: {
    borderBottomMm: 0.42,
    paddingBottomMm: 2.4,
    marginBottomMm: 3.2,
    titleSizeMm: 5.8,
    titleLineHeight: 1.08,
    titleMaxWidthPct: '58%',
    fieldsGapMm: 1.8,
    fieldRowHeightMm: 3.2,
    fieldGroupGapMm: 1.8,
    labelSizeMm: 2.6,
    labelLineHeight: 1,
    labelWidthMm: 9.5,
    lineWidthMm: 52,
    lineBorderBottomMm: 0.23,
    lineOffsetBottomMm: 0.3,
  },
  entry: {
    sectionGapMm: 2.2,
    headerGapMm: 4.5,
    headerKanjiPadRatio: 0.06,
    metaGapMm: 0.75,
    meaningSizeMm: 4.8,
    meaningLineHeight: 1.15,
    meaningMetaGapMm: 3,
    readingSizeMm: 2.85,
    readingLineHeight: 1.25,
    labelDetailGapMm: 2.4,
  },
  strokeStrip: {
    padRatio: 0.08,
    borderWidthMm: 0.2,
    svgStrokeWidth: 5.8,
  },
  grid: {
    borderWidthMm: 0.254, // 0.72pt
    cellPadRatio: 0.08,
    kanjiStrokeWidth: 5.2,
    traceOpacity: 0.2,
    fallbackFontScale: 96 / 109,
    guideStrokeWidthCrosshair: 0.9,
    guideStrokeWidthLine: 0.75,
    guideDotRadius: 0.85,
  },
  footer: {
    borderTopMm: 0.2,
    paddingTopMm: 1.6,
    fontSizeMm: 2.35,
    lineHeight: 1.2,
    brandLabel: 'Kanji Sheet',
  },
} as const;

// Symmetric crosshair dash segments starting from center (50, 50)
export const CROSSHAIR_DASH_SEGMENTS: ReadonlyArray<readonly [number, number]> = [
  [5, 9],
  [12, 16],
  [19, 23],
  [26, 30],
  [33, 37],
  [40, 44],
  [47, 50],
];

export const DOT_GUIDE_OFFSETS = [5, 10, 15, 20, 25, 30, 35, 40, 45] as const;

export interface SheetGuideSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SheetGuideDot {
  cx: number;
  cy: number;
  r: number;
}

export function getGuideGeometry(gridStyle: GridStyle): {
  strokeWidth: number;
  lines: SheetGuideSegment[];
  dots: SheetGuideDot[];
} {
  if (gridStyle === 'blank') {
    return { strokeWidth: 0, lines: [], dots: [] };
  }

  if (gridStyle === 'crosshair') {
    const lines: SheetGuideSegment[] = [
      { x1: 48, y1: 50, x2: 52, y2: 50 },
      { x1: 50, y1: 48, x2: 50, y2: 52 },
    ];
    for (const [from, to] of CROSSHAIR_DASH_SEGMENTS) {
      lines.push(
        { x1: 50, y1: 50 - from, x2: 50, y2: 50 - to },
        { x1: 50, y1: 50 + from, x2: 50, y2: 50 + to },
        { x1: 50 - from, y1: 50, x2: 50 - to, y2: 50 },
        { x1: 50 + from, y1: 50, x2: 50 + to, y2: 50 }
      );
    }
    return {
      strokeWidth: SHEET_STYLE_MM.grid.guideStrokeWidthCrosshair,
      lines,
      dots: [],
    };
  }

  if (gridStyle === 'line') {
    return {
      strokeWidth: SHEET_STYLE_MM.grid.guideStrokeWidthLine,
      lines: [
        { x1: 50, y1: 0, x2: 50, y2: 100 },
        { x1: 0, y1: 50, x2: 100, y2: 50 },
      ],
      dots: [],
    };
  }

  const r = SHEET_STYLE_MM.grid.guideDotRadius;
  const dots: SheetGuideDot[] = [{ cx: 50, cy: 50, r }];
  for (const offset of DOT_GUIDE_OFFSETS) {
    dots.push(
      { cx: 50, cy: 50 - offset, r },
      { cx: 50, cy: 50 + offset, r },
      { cx: 50 - offset, cy: 50, r },
      { cx: 50 + offset, cy: 50, r }
    );
  }
  return { strokeWidth: 0, lines: [], dots };
}

export interface KanjiSheetCellModel {
  key: string;
  isModel: boolean;
  isTrace: boolean;
}

export interface KanjiSheetEntryModel {
  entry: KanjiEntry;
  meaningsText: string;
  metaText: string;
  onyomiText: string | null;
  kunyomiText: string | null;
  exampleWordText: string | null;
  exampleMeaningText: string | null;
  rows: KanjiSheetCellModel[][];
}

export interface PracticeSheetPageModel {
  pageIndex: number;
  pageNumberLabel: string;
  isFirstPage: boolean;
  entries: KanjiSheetEntryModel[];
}

export interface PracticeSheetBlueprint {
  title: string;
  showNameDate: boolean;
  gridStyle: GridStyle;
  showStrokeOrder: boolean;
  boxesPerRow: number;
  rowsPerKanji: number;
  metrics: SheetLayoutMetrics;
  guide: ReturnType<typeof getGuideGeometry>;
  footerBrand: string;
  pages: PracticeSheetPageModel[];
}

export function isTraceGuideCell(
  rowIndex: number,
  colIndex: number,
  traceGuide: PracticeSheetOptions['traceGuide']
): boolean {
  if (rowIndex !== 0 || colIndex === 0) return false;
  if (traceGuide === 'row') return true;
  if (traceGuide === '3') return colIndex <= 3;
  return false;
}

export function buildKanjiEntryModel(
  entry: KanjiEntry,
  options: PracticeSheetOptions
): KanjiSheetEntryModel {
  const strokeLabel = `${entry.strokeCount} ${
    entry.strokeCount === 1 ? 'stroke' : 'strokes'
  }`;
  const metaText = entry.jlptLevel
    ? `${strokeLabel} · JLPT ${entry.jlptLevel}`
    : strokeLabel;

  const firstWord = entry.words[0];
  const onyomiText =
    options.showReadings && entry.onyomi.length > 0
      ? entry.onyomi.slice(0, 4).join('、')
      : null;
  const kunyomiText =
    options.showReadings && entry.kunyomi.length > 0
      ? entry.kunyomi.slice(0, 4).join('、')
      : null;
  const exampleWordText =
    options.showExampleWord && firstWord
      ? `${firstWord.word} (${firstWord.reading})`
      : null;
  const exampleMeaningText =
    options.showExampleWord && firstWord?.meanings[0]
      ? firstWord.meanings[0]
      : null;

  const rows: KanjiSheetCellModel[][] = Array.from(
    { length: options.rowsPerKanji },
    (_, rIdx) =>
      Array.from({ length: options.boxesPerRow }, (__, cIdx) => ({
        key: `${entry.character}-${rIdx}-${cIdx}`,
        isModel: rIdx === 0 && cIdx === 0,
        isTrace: isTraceGuideCell(rIdx, cIdx, options.traceGuide),
      }))
  );

  return {
    entry,
    meaningsText: entry.meanings.slice(0, 4).join(', '),
    metaText,
    onyomiText,
    kunyomiText,
    exampleWordText,
    exampleMeaningText,
    rows,
  };
}

export function buildPracticeSheetBlueprint(
  entries: KanjiEntry[],
  options: PracticeSheetOptions
): PracticeSheetBlueprint {
  const metrics = getSheetLayoutMetrics(options);
  const rawPages = paginatePracticeSheet(entries, options);
  const totalPages = rawPages.length;

  return {
    title: options.title.trim() || 'Kanji Practice Sheet',
    showNameDate: options.showNameDate,
    gridStyle: options.gridStyle,
    showStrokeOrder: options.showStrokeOrder,
    boxesPerRow: options.boxesPerRow,
    rowsPerKanji: options.rowsPerKanji,
    metrics,
    guide: getGuideGeometry(options.gridStyle),
    footerBrand: SHEET_STYLE_MM.footer.brandLabel,
    pages: rawPages.map((page) => ({
      pageIndex: page.pageIndex,
      pageNumberLabel: `Page ${page.pageIndex + 1} of ${totalPages}`,
      isFirstPage: page.isFirstPage,
      entries: page.entries.map((entry) => buildKanjiEntryModel(entry, options)),
    })),
  };
}
