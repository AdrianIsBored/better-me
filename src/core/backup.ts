import { allVersions } from './db/migrations';
import type { SqlDb, SqlValue } from './db/types';

/**
 * JSON backup of everything in the database (minus device-only state).
 * Format is versioned so future builds can still read old backups.
 */
export const BACKUP_FORMAT = 1;
export const BACKUP_APP_ID = 'better-me';

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  format: number;
  exportedAt: string;
  /** schema version per owner at export time */
  schema: Record<string, number>;
  tables: Record<string, Record<string, SqlValue>[]>;
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export async function createBackup(db: SqlDb, tables: string[]): Promise<BackupFile> {
  const out: BackupFile['tables'] = {};
  for (const t of tables) {
    if (!IDENT.test(t)) throw new Error(`Bad table name ${t}`);
    out[t] = await db.getAllAsync<Record<string, SqlValue>>(`SELECT * FROM ${t}`, []);
  }
  return {
    app: BACKUP_APP_ID,
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    schema: await allVersions(db),
    tables: out,
  };
}

/** Throws a readable error if the file can't be imported into this build. */
export function validateBackup(raw: unknown, currentSchema: Record<string, number>): BackupFile {
  if (!raw || typeof raw !== 'object') throw new Error('This file is not a Better Me backup.');
  const b = raw as Partial<BackupFile>;
  if (b.app !== BACKUP_APP_ID) throw new Error('This file is not a Better Me backup.');
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT)
    throw new Error('This backup was made by a newer version of the app. Update the app first.');
  if (!b.tables || typeof b.tables !== 'object') throw new Error('Backup has no data.');
  for (const [owner, v] of Object.entries(b.schema ?? {})) {
    if (v > (currentSchema[owner] ?? 0))
      throw new Error(`Backup data for "${owner}" is newer than this app (v${v} > v${currentSchema[owner] ?? 0}).`);
  }
  for (const [t, rows] of Object.entries(b.tables)) {
    if (!IDENT.test(t)) throw new Error(`Bad table name in backup: ${t}`);
    if (!Array.isArray(rows)) throw new Error(`Bad rows for table ${t}`);
  }
  return b as BackupFile;
}

/**
 * Replaces the contents of each known table with the backup's rows.
 * Unknown tables in the file are ignored; known tables missing from the file are left alone.
 * Only columns that exist in the current table are written.
 * Runs in one transaction: all or nothing.
 */
export async function restoreBackup(db: SqlDb, backup: BackupFile, knownTables: string[]): Promise<{ tables: number; rows: number }> {
  let tables = 0;
  let rowCount = 0;
  await db.withTransactionAsync(async () => {
    for (const t of knownTables) {
      const rows = backup.tables[t];
      if (!rows) continue;
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`, [])).map((c) => c.name);
      await db.runAsync(`DELETE FROM ${t}`, []);
      for (const row of rows) {
        const keys = Object.keys(row).filter((k) => cols.includes(k));
        if (keys.length === 0) continue;
        await db.runAsync(
          `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k] ?? null),
        );
        rowCount++;
      }
      tables++;
    }
  });
  return { tables, rows: rowCount };
}
