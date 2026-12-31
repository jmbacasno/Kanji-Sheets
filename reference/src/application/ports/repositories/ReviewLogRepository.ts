import type { ReviewLogRecord } from '@/domain/entities/reviewLog';

export interface ReviewLogRepository {
  getAll(): Promise<ReviewLogRecord[]>;
  getByCharacter(character: string): Promise<ReviewLogRecord[]>;
  add(record: Omit<ReviewLogRecord, 'id'>): Promise<number>;
  saveMany(records: readonly Omit<ReviewLogRecord, 'id'>[]): Promise<void>;
  delete(id: number): Promise<void>;
  clear(): Promise<void>;
}
