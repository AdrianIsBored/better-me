/**
 * The minimal database surface the app uses. expo-sqlite's SQLiteDatabase
 * satisfies it structurally; tests provide an in-memory sql.js adapter.
 */
export type SqlValue = string | number | null;
export type SqlParams = SqlValue[];

export interface SqlDb {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SqlParams): Promise<{ changes: number; lastInsertRowId: number }>;
  getAllAsync<T>(source: string, params: SqlParams): Promise<T[]>;
  getFirstAsync<T>(source: string, params: SqlParams): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface Migration {
  /** 1, 2, 3 … per owner. Never renumber or edit a shipped migration — add a new one. */
  version: number;
  name: string;
  up: string | ((db: SqlDb) => Promise<void>);
}
