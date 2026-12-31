import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  BoardSummary,
  KanjiProgressRecord,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import {
  addLocalDaysIso,
  isReviewDue,
  scheduleFlashcardReview,
} from '@/domain/services/reviewScheduler';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';

export function createDefaultKanjiRecord(character: string): KanjiProgressRecord {
  return {
    character,
    status: 'new',
    inStudyList: false,
    lastPracticedAt: null,
  };
}

export function getKanjiRecord(
  progress: Record<string, KanjiProgressRecord>,
  character: string
): KanjiProgressRecord {
  return progress[character] ?? createDefaultKanjiRecord(character);
}

export function isKanjiDue(
  record: KanjiProgressRecord,
  now: Date = new Date()
): boolean {
  return isReviewDue(record, now);
}

export function computeBoardSummary(
  kanjiList: KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): BoardSummary {
  let statusNew = 0;
  let learning = 0;
  let mastered = 0;
  let dueCount = 0;
  let studyListCount = 0;

  for (const item of kanjiList) {
    const rec = getKanjiRecord(progress, item.character);
    if (rec.status === 'mastered') mastered += 1;
    else if (rec.status === 'learning') learning += 1;
    else statusNew += 1;

    if (isKanjiDue(rec, now)) dueCount += 1;
    if (rec.inStudyList) studyListCount += 1;
  }

  const total = kanjiList.length;
  const masteryRate = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return {
    total,
    statusNew,
    learning,
    mastered,
    dueCount,
    studyListCount,
    masteryRate,
  };
}

export function spreadReviewDays(
  index: number,
  total: number,
  minDays: number,
  maxDays: number
): number {
  if (total <= 1) {
    return Math.round((minDays + maxDays) / 2);
  }
  return Math.round(minDays + (index / (total - 1)) * (maxDays - minDays));
}

export function computeManualStatusRecord(
  prev: KanjiProgressRecord,
  status: MasteryStatus,
  now: Date = new Date()
): KanjiProgressRecord {
  if (status === 'new') {
    return {
      ...prev,
      status: 'new',
      fsrs: undefined,
    };
  }

  if (status === 'learning') {
    if (prev.status === 'learning') {
      return prev;
    }
    return {
      ...prev,
      status: 'learning',
      fsrs: undefined,
    };
  }

  const nextInterval = Math.max(7, prev.fsrs?.scheduled_days ?? 0);
  const nextReviewDue = addLocalDaysIso(now, 14);
  return {
    ...prev,
    status: 'mastered',
    fsrs: createFsrsStateForManualStatus(
      'mastered',
      nextInterval,
      now,
      nextReviewDue
    ),
  };
}

export function scheduleNextReview(
  prev: KanjiProgressRecord,
  rating: ReviewRating,
  now: Date = new Date(),
  isRetry: boolean = false
): KanjiProgressRecord {
  return scheduleFlashcardReview(prev, rating, { now, isRetry });
}

export const KANJI_CHAR_REGEX = /[\u4E00-\u9FAF\u3400-\u4DBF]/;
const KANJI_CHAR_GLOBAL_REGEX = /[\u4E00-\u9FAF\u3400-\u4DBF]/g;

export function isKanjiChar(character: string): boolean {
  return KANJI_CHAR_REGEX.test(character);
}

export function extractUniqueKanjiChars(inputText: string): string[] {
  const matches = inputText.match(KANJI_CHAR_GLOBAL_REGEX) ?? [];
  return Array.from(new Set(matches));
}
