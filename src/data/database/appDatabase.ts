import { File, Paths } from 'expo-file-system';
import { backupDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { logger } from '../../platform/logging/logger';
import { AppError } from '../../shared/errors/AppError';
import { migrateDatabase, type MigrationResult } from '../migrations/migrate';
import { CONNECTION_PRAGMAS } from './schema';
import { type ExpoConnection, wrapExpoDatabase } from './expoConnection';
import { type AppDatabase, WriteQueue } from './writeQueue';

export const DB_NAME = 'counter.db';
/** The prototype's database file, imported once if present. */
export const LEGACY_DB_NAME = 'reward-proto.db';
const IMPORT_TEMP_NAME = 'counter.importing.db';

export type ExpoAppDatabase = AppDatabase & {
  read: ExpoConnection;
  writeConnection: ExpoConnection;
  migration: MigrationResult;
};

let instance: Promise<ExpoAppDatabase> | null = null;

function sqliteFile(name: string): File {
  return new File(Paths.document, 'SQLite', name);
}

async function openConnection(name: string, newConnection: boolean): Promise<ExpoConnection> {
  const raw = await openDatabaseAsync(name, { useNewConnection: newConnection });
  const conn = wrapExpoDatabase(raw);
  await conn.exec(CONNECTION_PRAGMAS);
  return conn;
}

/**
 * First launch after replacing the prototype: copy its database with the
 * SQLite backup API into a temporary file, and only rename that into place
 * once the copy finished. The prototype file itself is never modified, so a
 * failure here can always be retried.
 */
async function importLegacyIfNeeded(): Promise<void> {
  if (sqliteFile(DB_NAME).exists || !sqliteFile(LEGACY_DB_NAME).exists) return;
  const temp = sqliteFile(IMPORT_TEMP_NAME);
  if (temp.exists) temp.delete();
  const source = await openDatabaseAsync(LEGACY_DB_NAME, { useNewConnection: true });
  const dest = await openDatabaseAsync(IMPORT_TEMP_NAME, { useNewConnection: true });
  try {
    await backupDatabaseAsync({ sourceDatabase: source, destDatabase: dest });
    await dest.execAsync('PRAGMA journal_mode = DELETE;');
  } finally {
    await dest.closeAsync();
    await source.closeAsync();
  }
  await temp.move(sqliteFile(DB_NAME));
  logger.info('db.legacy_imported');
}

async function open(): Promise<ExpoAppDatabase> {
  try {
    await importLegacyIfNeeded();
    const writeConnection = await openConnection(DB_NAME, true);
    const migration = await migrateDatabase(writeConnection, logger);
    const read = await openConnection(DB_NAME, true);
    return { read, writeConnection, queue: new WriteQueue(), migration };
  } catch (error) {
    logger.error('db.init_failed', undefined, error);
    if (error instanceof AppError) throw error;
    throw new AppError('db_init_failed', { cause: error });
  }
}

/**
 * The single app database. A failed open is not cached, so the user can
 * retry; the database file is never deleted to "recover" (docs/07).
 */
export function getAppDatabase(): Promise<ExpoAppDatabase> {
  if (!instance) {
    instance = open();
    instance.catch(() => {
      instance = null;
    });
  }
  return instance;
}

/** Path helpers for backup/restore. */
export function liveDatabaseFile(): File {
  return sqliteFile(DB_NAME);
}
