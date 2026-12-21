import initSqlJs from 'sql.js';

import type { SqlDb, SqlParams } from '../db/types';

/** In-memory SQLite (sql.js) implementing the app's SqlDb interface, for tests. */
export async function createTestDb(): Promise<SqlDb & { close(): void }> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  const all = <T>(sql: string, params: SqlParams = []): T[] => {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject() as T);
    stmt.free();
    return rows;
  };
  let depth = 0;
  return {
    async execAsync(sql) {
      db.exec(sql);
    },
    async runAsync(sql, params = []) {
      db.run(sql, params);
      const changes = db.getRowsModified();
      const id = all<{ id: number }>('SELECT last_insert_rowid() AS id')[0]?.id ?? 0;
      return { changes, lastInsertRowId: id };
    },
    async getAllAsync<T>(sql: string, params: SqlParams = []) {
      return all<T>(sql, params);
    },
    async getFirstAsync<T>(sql: string, params: SqlParams = []) {
      return all<T>(sql, params)[0] ?? null;
    },
    async withTransactionAsync(task) {
      if (depth > 0) return task();
      depth++;
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
    close: () => db.close(),
  };
}
