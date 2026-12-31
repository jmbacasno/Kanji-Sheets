export interface QuickKanjiSet {
  id: string;
  label: string;
  chars: string[];
}

export const STARTER_KANJI = ['日', '月', '水', '火', '木'];

export const QUICK_KANJI_SETS: QuickKanjiSet[] = [
  {
    id: 'starter',
    label: 'Elements',
    chars: ['日', '月', '水', '火', '木'],
  },
  {
    id: 'numbers',
    label: 'Numbers',
    chars: ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'],
  },
  {
    id: 'nature',
    label: 'Nature',
    chars: ['山', '川', '田', '空', '雨', '花'],
  },
  {
    id: 'time',
    label: 'Time',
    chars: ['年', '時', '分', '今', '先', '週'],
  },
];
