export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface KanjiWord {
  word: string;
  jmdictId: number | null;
  jlptLevel?: JlptLevel | null;
  reading: string;
  romaji: string;
  partOfSpeech: string[];
  meanings: string[];
}

export interface KanjiEntry {
  character: string;
  unicode: string;
  jlptLevel?: JlptLevel;
  grade: number;
  strokeCount: number;
  frequency?: number | null;
  radical: string;
  radicalNumber: number;
  components: string[];
  onyomi: string[];
  kunyomi: string[];
  nanori: string[];
  meanings: string[];
  words: KanjiWord[];
}

export interface KanjiVGStroke {
  id: string;
  d: string;
  type: string;
}

export interface KanjiVGStrokeNumber {
  x: number;
  y: number;
  n: number;
}

export interface KanjiStrokeData {
  code: string;
  paths: KanjiVGStroke[];
  nums: KanjiVGStrokeNumber[];
}

export interface ComponentEntry {
  component: string;
  componentNumber: number;
  display: string;
  radicalNumber: number | null;
  strokeCount: number;
  meanings: string[];
}
