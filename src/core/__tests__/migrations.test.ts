import { coreMigrations } from '../db/coreMigrations';
import { allVersions, currentVersion, runMigrations } from '../db/migrations';
import type { Migration } from '../db/types';
import { createBackup, restoreBackup, validateBackup } from '../backup';
import { createTestDb } from './sqljsDb';

describe('migrations', () => {
  it('applies core migrations once and records the version', async () => {
    const db = await createTestDb();
    expect(await runMigrations(db, 'core', coreMigrations)).toEqual([1]);
    expect(await runMigrations(db, 'core', coreMigrations)).toEqual([]);
    expect(await currentVersion(db, 'core')).toBe(1);
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table'", []);
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['settings', 'module_state', 'day_log', 'schedule_rules', 'daily_progress']),
    );
  });

  it('only runs new migrations when a module adds one', async () => {
    const db = await createTestDb();
    const v1: Migration[] = [{ version: 1, name: 'a', up: 'CREATE TABLE m_a (id INTEGER)' }];
    await runMigrations(db, 'm', v1);
    const v2 = [...v1, { version: 2, name: 'b', up: 'ALTER TABLE m_a ADD COLUMN x TEXT' }];
    expect(await runMigrations(db, 'm', v2)).toEqual([2]);
    expect(await allVersions(db)).toEqual({ m: 2 });
  });

  it('rolls back a failing migration and stays on the last good version', async () => {
    const db = await createTestDb();
    const ms: Migration[] = [
      { version: 1, name: 'ok', up: 'CREATE TABLE t (id INTEGER)' },
      { version: 2, name: 'bad', up: 'CREATE TABLE t2 (id INTEGER); THIS IS NOT SQL;' },
    ];
    await expect(runMigrations(db, 'x', ms)).rejects.toThrow();
    expect(await currentVersion(db, 'x')).toBe(1);
    const t2 = await db.getAllAsync("SELECT name FROM sqlite_master WHERE name='t2'", []);
    expect(t2).toHaveLength(0);
  });

  it('rejects badly numbered migrations', async () => {
    const db = await createTestDb();
    await expect(runMigrations(db, 'y', [{ version: 2, name: 'x', up: '' }])).rejects.toThrow(/numbered/);
  });

  it('refuses to run when the database is newer than the app', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'z', [
      { version: 1, name: 'a', up: 'CREATE TABLE z1 (id INTEGER)' },
      { version: 2, name: 'b', up: 'CREATE TABLE z2 (id INTEGER)' },
    ]);
    await expect(runMigrations(db, 'z', [{ version: 1, name: 'a', up: '' }])).rejects.toThrow(/newer backup/);
  });
});

describe('backup', () => {
  it('round-trips data and replaces existing rows', async () => {
    const db = await createTestDb();
    await runMigrations(db, 'core', coreMigrations);
    await db.runAsync("INSERT INTO settings VALUES ('core','weightKg','60')", []);
    const backup = await createBackup(db, ['settings']);

    await db.runAsync("UPDATE settings SET value='99'", []);
    await db.runAsync("INSERT INTO settings VALUES ('core','other','1')", []);
    const valid = validateBackup(JSON.parse(JSON.stringify(backup)), await allVersions(db));
    await restoreBackup(db, valid, ['settings']);

    expect(await db.getAllAsync('SELECT namespace, key, value FROM settings', [])).toEqual([
      { namespace: 'core', key: 'weightKg', value: '60' },
    ]);
  });

  it('rejects foreign files and backups from newer schemas', () => {
    expect(() => validateBackup({ hello: 1 }, {})).toThrow(/not a Better Me backup/);
    expect(() =>
      validateBackup({ app: 'better-me', format: 1, exportedAt: '', schema: { core: 5 }, tables: {} }, { core: 1 }),
    ).toThrow(/newer/);
    expect(() =>
      validateBackup({ app: 'better-me', format: 1, exportedAt: '', schema: {}, tables: { 'x; DROP': [] } }, {}),
    ).toThrow(/Bad table/);
  });
});
