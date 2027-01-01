export type PaperSize = 'a4' | 'letter' | 'legal';

export type GridStyle = 'crosshair' | 'line' | 'dotted' | 'blank';

export type TraceGuideMode = 'none' | '3' | 'row';

export interface PracticeSheetOptions {
  title: string;
  paperSize: PaperSize;
  gridStyle: GridStyle;
  rowsPerKanji: 1 | 2 | 3 | 4 | 5;
  boxesPerRow: 8 | 10 | 12;
  traceGuide: TraceGuideMode;
  showStrokeOrder: boolean;
  showReadings: boolean;
  showExampleWord: boolean;
  showNameDate: boolean;
}

export const MAX_KANJI_PER_SHEET = 100;

export const DEFAULT_PRACTICE_SHEET_OPTIONS: PracticeSheetOptions = {
  title: 'Kanji Practice Sheet',
  paperSize: 'a4',
  gridStyle: 'crosshair',
  rowsPerKanji: 2,
  boxesPerRow: 8,
  traceGuide: '3',
  showStrokeOrder: true,
  showReadings: true,
  showExampleWord: true,
  showNameDate: true,
};

export const PAPER_DIMENSIONS: Record<
  PaperSize,
  { widthMm: number; heightMm: number; label: string; cssSize: string }
> = {
  a4: { widthMm: 210, heightMm: 297, label: 'A4', cssSize: 'A4 portrait' },
  letter: {
    widthMm: 215.9,
    heightMm: 279.4,
    label: 'US Letter',
    cssSize: 'letter portrait',
  },
  legal: {
    widthMm: 215.9,
    heightMm: 355.6,
    label: 'Legal',
    cssSize: 'legal portrait',
  },
};

export const PRACTICE_SHEET_COLORS = {
  paper: '#FFFFFF',
  ink: '#1F1D1B',
  muted: '#66615A',
  subtle: '#9C968D',
  vermilion: '#A92F25',
  border: '#8E887E',
  lightBorder: '#D8D3C9',
  guide: '#CCC6BA',
  trace: 'rgba(31, 29, 27, 0.2)',
  tintBg: '#F8F6F1',
} as const;

export interface SavedSheetPreset {
  id: string;
  name: string;
  kanji: string[];
  options: PracticeSheetOptions;
  savedAt: string;
}
