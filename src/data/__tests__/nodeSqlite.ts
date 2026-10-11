import Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { logger } from '../../platform/logging/logger';
import { CONNECTION_PRAGMAS } from '../database/schema';
import type { SqlConnection, SqlValue } from '../database/types';
import { type AppDatabase, WriteQueue } from '../database/writeQueue';
import { migrateDatabase } from '../migrations/migrate';

/** better-sqlite3 behind the app's async SqlConnection interface. */
export function nodeConnection(file: string): SqlConnection & { raw: Database.Database } {
  const raw = new Database(file);
  const bind = (params?: readonly SqlValue[]) =>
    (params ?? []).map((p) => (p instanceof Uint8Array ? Buffer.from(p) : p));
  return {
    raw,
    async exec(sql) {
      raw.exec(sql);
    },
    async run(sql, params) {
      const r = raw.prepare(sql).run(...bind(params));
      return { changes: r.changes, lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async get<T>(sql: string, params?: readonly SqlValue[]) {
      return (raw.prepare(sql).get(...bind(params)) as T | undefined) ?? null;
    },
    async all<T>(sql: string, params?: readonly SqlValue[]) {
      return raw.prepare(sql).all(...bind(params)) as T[];
    },
    async close() {
      raw.close();
    },
  };
}

export type TestDb = AppDatabase & {
  file: string;
  dir: string;
  reopen(): Promise<TestDb>;
  dispose(): Promise<void>;
};

export function tempDbFile(): { dir: string; file: string } {
  const dir = mkdtempSync(join(tmpdir(), 'counter-int-'));
  return { dir, file: join(dir, 'counter.db') };
}

/** Opens (and migrates) a production-shaped database on a real file. */
export async function openTestDb(existing?: { dir: string; file: string }): Promise<TestDb> {
  const { dir, file } = existing ?? tempDbFile();
  const writeConnection = nodeConnection(file);
  writeConnection.raw.exec(CONNECTION_PRAGMAS);
  await migrateDatabase(writeConnection, logger);
  const read = nodeConnection(file);
  read.raw.exec(CONNECTION_PRAGMAS);
  const db: TestDb = {
    read,
    writeConnection,
    queue: new WriteQueue(),
    file,
    dir,
    async reopen() {
      await db.queue.drain();
      await read.close();
      await writeConnection.close();
      return openTestDb({ dir, file });
    },
    async dispose() {
      await db.queue.drain();
      try {
        await read.close();
        await writeConnection.close();
      } catch {
        // already closed by reopen()
      }
      rmSync(dir, { recursive: true, force: true });
    },
  };
  return db;
}
