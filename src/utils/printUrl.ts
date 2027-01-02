import {
  DEFAULT_PRACTICE_SHEET_OPTIONS,
  MAX_KANJI_PER_SHEET,
  type GridStyle,
  type PaperSize,
  type PracticeSheetOptions,
  type TraceGuideMode,
} from '@/types/sheet';

const PRINT_HASH_PREFIX = '#print=';

const VALID_PAPER_SIZES = new Set<PaperSize>(['a4', 'letter', 'legal']);
const VALID_GRID_STYLES = new Set<GridStyle>([
  'crosshair',
  'line',
  'dotted',
  'blank',
]);
const VALID_TRACE_MODES = new Set<TraceGuideMode>(['none', '3', 'row']);
const VALID_ROWS = new Set<number>([1, 2, 3, 4, 5]);
const VALID_BOXES = new Set<number>([8, 10, 12]);

export interface PrintPayload {
  chars: string[];
  options: PracticeSheetOptions;
}

interface CompactPrintPayload {
  c: string[];
  o: PracticeSheetOptions;
}

function sanitizeOptions(raw: unknown): PracticeSheetOptions {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PRACTICE_SHEET_OPTIONS };
  }
  const input = raw as Partial<PracticeSheetOptions>;
  const defaults = DEFAULT_PRACTICE_SHEET_OPTIONS;

  return {
    title: typeof input.title === 'string' ? input.title : defaults.title,
    paperSize:
      input.paperSize && VALID_PAPER_SIZES.has(input.paperSize)
        ? input.paperSize
        : defaults.paperSize,
    gridStyle:
      input.gridStyle && VALID_GRID_STYLES.has(input.gridStyle)
        ? input.gridStyle
        : defaults.gridStyle,
    rowsPerKanji:
      typeof input.rowsPerKanji === 'number' && VALID_ROWS.has(input.rowsPerKanji)
        ? (input.rowsPerKanji as PracticeSheetOptions['rowsPerKanji'])
        : defaults.rowsPerKanji,
    boxesPerRow:
      typeof input.boxesPerRow === 'number' && VALID_BOXES.has(input.boxesPerRow)
        ? (input.boxesPerRow as PracticeSheetOptions['boxesPerRow'])
        : defaults.boxesPerRow,
    traceGuide:
      input.traceGuide && VALID_TRACE_MODES.has(input.traceGuide)
        ? input.traceGuide
        : defaults.traceGuide,
    showStrokeOrder:
      typeof input.showStrokeOrder === 'boolean'
        ? input.showStrokeOrder
        : defaults.showStrokeOrder,
    showReadings:
      typeof input.showReadings === 'boolean'
        ? input.showReadings
        : defaults.showReadings,
    showExampleWord:
      typeof input.showExampleWord === 'boolean'
        ? input.showExampleWord
        : defaults.showExampleWord,
    showNameDate:
      typeof input.showNameDate === 'boolean'
        ? input.showNameDate
        : defaults.showNameDate,
  };
}

/**
 * Encodes the current kanji selection and sheet settings into a self-contained
 * URL hash so a dedicated print tab works on both root paths and GitHub Pages.
 */
export function buildPrintUrl(
  chars: string[],
  options: PracticeSheetOptions
): string {
  const payload: CompactPrintPayload = {
    c: chars.slice(0, MAX_KANJI_PER_SHEET),
    o: options,
  };
  const encoded = encodeURIComponent(JSON.stringify(payload));
  if (typeof window === 'undefined') {
    return `${PRINT_HASH_PREFIX}${encoded}`;
  }
  return `${window.location.origin}${window.location.pathname}${window.location.search}${PRINT_HASH_PREFIX}${encoded}`;
}

export function parsePrintPayloadFromHash(hash: string): PrintPayload | null {
  if (!hash.startsWith(PRINT_HASH_PREFIX)) return null;
  const encoded = hash.slice(PRINT_HASH_PREFIX.length);
  if (!encoded) return null;

  try {
    const parsed = JSON.parse(decodeURIComponent(encoded)) as Partial<CompactPrintPayload>;
    if (!Array.isArray(parsed.c)) return null;

    const chars = parsed.c
      .filter((ch): ch is string => typeof ch === 'string' && ch.length > 0)
      .slice(0, MAX_KANJI_PER_SHEET);

    return {
      chars,
      options: sanitizeOptions(parsed.o),
    };
  } catch {
    return null;
  }
}
