import type { KanjiEntry, KanjiStrokeData } from '@/types/kanji';

let cachedKanjiList: KanjiEntry[] | null = null;
let kanjiListPromise: Promise<KanjiEntry[]> | null = null;

let cachedStrokesMap: Record<string, KanjiStrokeData> | null = null;
let strokesPromise: Promise<Record<string, KanjiStrokeData>> | null = null;

export async function loadKanjiDataset(): Promise<KanjiEntry[]> {
  if (cachedKanjiList) return cachedKanjiList;
  if (!kanjiListPromise) {
    kanjiListPromise = fetch(`${import.meta.env.BASE_URL}data/kanji.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load kanji dataset');
        return res.json() as Promise<KanjiEntry[]>;
      })
      .then((data) => {
        cachedKanjiList = data;
        return data;
      })
      .catch((err) => {
        kanjiListPromise = null;
        throw err;
      });
  }
  return kanjiListPromise;
}

export async function loadKanjiStrokes(): Promise<Record<string, KanjiStrokeData>> {
  if (cachedStrokesMap) return cachedStrokesMap;
  if (!strokesPromise) {
    strokesPromise = fetch(`${import.meta.env.BASE_URL}data/kanji-strokes.json`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load stroke order dataset');
        return res.json() as Promise<Record<string, KanjiStrokeData>>;
      })
      .then((data) => {
        cachedStrokesMap = data;
        return data;
      })
      .catch((err) => {
        strokesPromise = null;
        throw err;
      });
  }
  return strokesPromise;
}
