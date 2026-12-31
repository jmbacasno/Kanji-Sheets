import type { KanjiProgressRecord, ReviewRating } from '@/domain/entities/progress';
import type { ReviewLogRecord } from '@/domain/entities/reviewLog';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  createDefaultKanjiRecord,
  scheduleNextReview,
} from '@/domain/services/kanjiEngine';
import {
  DEFAULT_REVIEW_DAILY_LIMIT,
  advanceReviewQueue,
  computeReviewDayState,
  previewFlashcardRatings,
  type RatingPreview,
  type ReviewDayState,
  type ReviewQueueItem,
} from '@/domain/services/reviewScheduler';
import {
  getCardStage,
  isShortTermState,
  type CardStage,
} from '@/domain/services/scheduler';

export { getCardStage, type CardStage };

export interface ReviewAnswerSnapshot {
  character: string;
  wasRetry: boolean;
  previousProgress: KanjiProgressRecord | null;
  reviewLogId?: number;
}

export interface SubmitReviewResult {
  snapshot: ReviewAnswerSnapshot;
  updatedProgress: KanjiProgressRecord;
  staysInSession: boolean;
  scheduledMinutes: number;
  recordedDurationMs?: number;
}

export class ReviewService {
  constructor(private readonly uow: UnitOfWork) {}

  async getAllReviewLogs(): Promise<ReviewLogRecord[]> {
    return this.uow.reviewLogs.getAll();
  }

  async getReviewLogsByCharacter(character: string): Promise<ReviewLogRecord[]> {
    return this.uow.reviewLogs.getByCharacter(character);
  }

  async getReviewDayState(now: Date = new Date()): Promise<ReviewDayState> {
    const [allKanji, progress, reviewLogs, quizHistory, user] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.progress.getAll(),
      this.uow.reviewLogs.getAll(),
      this.uow.quizHistory.getAll(),
      this.uow.user.get(),
    ]);

    const dailyLimit = Math.max(
      1,
      user.dailyReviewTarget || DEFAULT_REVIEW_DAILY_LIMIT
    );

    return computeReviewDayState({
      allKanji,
      progress,
      goalType: user.goalType,
      dailyLimit,
      reviewLogs,
      quizHistory,
      now,
    });
  }

  previewRatings(
    record: KanjiProgressRecord,
    now: Date = new Date()
  ): Record<ReviewRating, RatingPreview> {
    return previewFlashcardRatings(record, now);
  }

  advanceQueue(
    queue: readonly ReviewQueueItem[],
    cursor: number,
    rating: ReviewRating,
    options?: { staysInSession?: boolean; scheduledMinutes?: number }
  ): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
    return advanceReviewQueue(queue, cursor, rating, options);
  }

  async submitAnswer(
    character: string,
    rating: ReviewRating,
    isRetry: boolean = false,
    durationMs?: number
  ): Promise<SubmitReviewResult> {
    return this.uow.transaction(async () => {
      const existingProgress = await this.uow.progress.getByCharacter(character);

      const snapshot: ReviewAnswerSnapshot = {
        character,
        wasRetry: isRetry,
        previousProgress: existingProgress
          ? {
              ...existingProgress,
              fsrs: existingProgress.fsrs
                ? { ...existingProgress.fsrs }
                : undefined,
            }
          : null,
      };

      const now = new Date();
      const prev = existingProgress ?? createDefaultKanjiRecord(character);
      const updatedProgress = scheduleNextReview(prev, rating, now, false);
      const staysInSession = isShortTermState(updatedProgress.fsrs?.state);
      const scheduledMinutes =
        staysInSession && updatedProgress.fsrs?.due
          ? Math.max(
              1,
              Math.round(
                (Date.parse(updatedProgress.fsrs.due) - now.getTime()) / 60_000
              )
            )
          : (updatedProgress.fsrs?.scheduled_days ?? 0) * 1440;

      const recordedDurationMs =
        durationMs !== undefined && Number.isFinite(durationMs) && durationMs >= 0
          ? Math.round(durationMs)
          : undefined;

      const reviewLogEntry: Omit<ReviewLogRecord, 'id'> = {
        character,
        rating,
        reviewedAt: now.getTime(),
        isRetry,
        stateBefore: prev.fsrs?.state ?? 0,
        intervalBefore: prev.fsrs?.scheduled_days ?? 0,
        intervalAfter: updatedProgress.fsrs?.scheduled_days ?? 0,
        ...(recordedDurationMs !== undefined
          ? { durationMs: recordedDurationMs }
          : {}),
      };

      const [, reviewLogId] = await Promise.all([
        this.uow.progress.save(updatedProgress),
        this.uow.reviewLogs.add(reviewLogEntry),
      ]);

      snapshot.reviewLogId = reviewLogId;

      return {
        snapshot,
        updatedProgress,
        staysInSession,
        scheduledMinutes,
        recordedDurationMs,
      };
    });
  }

  async restoreAnswer(snapshot: ReviewAnswerSnapshot): Promise<void> {
    await this.uow.transaction(async () => {
      await Promise.all([
        snapshot.previousProgress
          ? this.uow.progress.save(snapshot.previousProgress)
          : this.uow.progress.deleteMany([snapshot.character]),
        snapshot.reviewLogId !== undefined
          ? this.uow.reviewLogs.delete(snapshot.reviewLogId)
          : Promise.resolve(),
      ]);
    });
  }
}
