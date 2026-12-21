import type { Migration, SqlDb } from './types';

/**
 * Versioned migrations, tracked per owner ('core' or a module id) in
 * `schema_migrations`. Each migration runs in its own transaction together
 * with the row that records it, so a failure leaves the DB at the last good version.
 */

export async function ensureMigrationsTable(db: SqlDb): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      owner TEXT NOT NULL,
      version INTEGER NOT NULL,
      name TEXT NOT NULL,
      applied_at INTEGER NOT NULL,
      PRIMARY KEY (owner, version)
    );
  `);
}

export function validateMigrations(owner: string, migrations: Migration[]): void {
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) {
      throw new Error(
        `Migrations for "${owner}" must be numbered 1, 2, 3… in order; found version ${m.version} at position ${i + 1}`,
      );
    }
  });
}

export async function currentVersion(db: SqlDb, owner: string): Promise<number> {
  const row = await db.getFirstAsync<{ v: number | null }>(
    'SELECT MAX(version) AS v FROM schema_migrations WHERE owner = ?',
    [owner],
  );
  return row?.v ?? 0;
}

/** Runs pending migrations; returns the versions applied. */
export async function runMigrations(db: SqlDb, owner: string, migrations: Migration[]): Promise<number[]> {
  validateMigrations(owner, migrations);
  await ensureMigrationsTable(db);
  const from = await currentVersion(db, owner);
  if (from > migrations.length) {
    throw new Error(
      `Database for "${owner}" is at version ${from} but this app only knows ${migrations.length}. ` +
        'Was a newer backup imported into an older build?',
    );
  }
  const applied: number[] = [];
  for (const m of migrations.slice(from)) {
    await db.withTransactionAsync(async () => {
      if (typeof m.up === 'string') await db.execAsync(m.up);
      else await m.up(db);
      await db.runAsync('INSERT INTO schema_migrations (owner, version, name, applied_at) VALUES (?, ?, ?, ?)', [
        owner,
        m.version,
        m.name,
        Date.now(),
      ]);
    });
    applied.push(m.version);
  }
  return applied;
}

export async function allVersions(db: SqlDb): Promise<Record<string, number>> {
  await ensureMigrationsTable(db);
  const rows = await db.getAllAsync<{ owner: string; v: number }>(
    'SELECT owner, MAX(version) AS v FROM schema_migrations GROUP BY owner',
    [],
  );
  return Object.fromEntries(rows.map((r) => [r.owner, r.v]));
}
