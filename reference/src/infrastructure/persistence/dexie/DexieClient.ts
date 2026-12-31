import Dexie, { type Table } from 'dexie';
import type {
  ComponentEntry,
  KanjiComponentsEntry,
  KanjiEntry,
  RadicalEntry,
} from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { QuizHistoryRecord } from '@/domain/entities/quiz';
import type { ReviewLogRecord } from '@/domain/entities/reviewLog';
import type { StrokeCacheRecord } from '@/domain/entities/stroke';
import type { UserRecord } from '@/domain/entities/user';

export interface StoredUserRow extends UserRecord {
  id: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export const SINGLETON_ROW_ID = 'current';

export class DexieClient extends Dexie {
  kanji!: Table<KanjiEntry, string>;
  radicals!: Table<RadicalEntry, string>;
  components!: Table<ComponentEntry, string>;
  kanjiComponents!: Table<KanjiComponentsEntry, string>;
  kanjiProgress!: Table<KanjiProgressRecord, string>;
  quizHistory!: Table<QuizHistoryRecord, number>;
  reviewLogs!: Table<ReviewLogRecord, number>;
  strokeCache!: Table<StrokeCacheRecord, string>;
  user!: Table<StoredUserRow, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super('KanjiGoTrackerDB');
    this.version(1).stores({
      kanji: 'character, level, grade, frequency',
      radicals: 'radical, radicalNumber, strokes',
      components: 'component, strokes',
      kanjiComponents: 'character, *components',
      kanjiProgress: 'character, status, inStudyList',
      quizHistory: '++id, sessionId, character, quizType, answeredAt',
      reviewLogs: '++id, character, reviewedAt, rating',
      strokeCache: 'character',
      user: 'id',
      meta: 'key',
    });
  }
}

export const dexieClient = new DexieClient();
