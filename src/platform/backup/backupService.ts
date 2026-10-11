import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { backupDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { countDataset, validateStagedDatabase } from '../../data/backup/restoreChecks';
import type { ExpoAppDatabase } from '../../data/database/appDatabase';
import { wrapExpoDatabase } from '../../data/database/expoConnection';
import { CONNECTION_PRAGMAS, SCHEMA_VERSION } from '../../data/database/schema';
import { migrateDatabase } from '../../data/migrations/migrate';
import {
  BACKUP_DB_NAME,
  BACKUP_FORMAT_VERSION,
  BACKUP_MANIFEST_NAME,
  type BackupManifest,
  backupFileName,
  classifyArchivePath,
  RESTORE_LIMITS,
  validateManifest,
} from '../../domain/backup/manifest';
import {
  type ByteSink,
  type ByteSource,
  extractEntry,
  readEntryText,
  readZipDirectory,
  textSource,
  writeZip,
  type ZipEntryInfo,
  ZipFormatError,
  type ZipInput,
} from '../../domain/backup/zip';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../logging/logger';

const SNAPSHOT_DB = 'backup-snapshot.db';
const STAGING_DB = 'restore-staging.db';
const SAFETY_DB = 'safety-before-restore.db';
const UTI = 'com.jason.counter.backup';

const sqliteFile = (name: string) => new File(Paths.document, 'SQLite', name);
const yieldToUi = () => new Promise<void>((r) => setTimeout(r, 0));
let tick = 0;
/** Yield every few chunks: keeps spinners alive without slowing big copies. */
const pause = async () => {
  if (++tick % 4 === 0) await yieldToUi();
};

function removeFile(f: File) {
  try {
    if (f.exists) f.delete();
  } catch (error) {
    logger.warn('backup.cleanup_failed', undefined, error);
  }
}

function removeSqliteFiles(name: string) {
  for (const suffix of ['', '-wal', '-shm', '-journal']) removeFile(sqliteFile(`${name}${suffix}`));
}

function removeDir(d: Directory) {
  try {
    if (d.exists) d.delete();
  } catch (error) {
    logger.warn('backup.cleanup_failed', undefined, error);
  }
}

function fileSource(file: File): ByteSource & { close: () => void } {
  const handle = file.open(FileMode.ReadOnly);
  const size = file.size;
  return {
    size,
    read(offset, length) {
      handle.offset = offset;
      return handle.readBytes(length);
    },
    close: () => handle.close(),
  };
}

function fileSink(file: File): ByteSink & { close: () => void } {
  if (file.exists) file.delete();
  file.create({ intermediates: true });
  const handle = file.open(FileMode.WriteOnly);
  return { write: (bytes) => handle.writeBytes(bytes), close: () => handle.close() };
}

async function snapshotLiveDatabase(db: ExpoAppDatabase): Promise<File> {
  removeSqliteFiles(SNAPSHOT_DB);
  const dest = await openDatabaseAsync(SNAPSHOT_DB, { useNewConnection: true });
  try {
    // Queued behind pending writes, so the snapshot includes every accepted add.
    await db.queue.enqueue(() =>
      backupDatabaseAsync({ sourceDatabase: db.read.raw, destDatabase: dest }),
    );
    // A self-contained single file: no WAL sidecar to forget.
    await dest.execAsync('PRAGMA journal_mode = DELETE;');
  } finally {
    await dest.closeAsync();
  }
  return sqliteFile(SNAPSHOT_DB);
}

export type BackupResult = {
  status: 'shared' | 'dismissed';
  counts: { counters: number; entries: number; rewards: number };
};

/**
 * Creates a .counterbackup and hands it to the iOS share sheet. Counter never
 * uploads it; the user chooses where it goes. A failure leaves no partial file.
 */
const exportsDir = () => new Directory(Paths.cache, 'backups');

/**
 * Removes previously exported backup files from Counter's private cache.
 * iOS resolves the share sheet when it hands off to a destination (e.g.
 * "Save to Files"), *before* that destination has copied the file — so an
 * export is only cleaned up at the next export, launch or Delete All Data.
 */
export function clearExportedBackups(): void {
  removeDir(exportsDir());
}

export async function createAndShareBackup(db: ExpoAppDatabase): Promise<BackupResult> {
  clearExportedBackups();
  const out = new File(exportsDir(), backupFileName(new Date()));
  let complete = false;
  const sources: { close: () => void }[] = [];
  try {
    const snapshot = await snapshotLiveDatabase(db);
    const counts = await countDataset(db.read);
    const rewards = await db.read.all<{ counter_id: string; relative_path: string }>(
      'SELECT counter_id, relative_path FROM counter_rewards',
    );

    const inputs: ZipInput[] = [];
    const rewardInputs: ZipInput[] = [];
    for (const r of rewards) {
      const f = new File(Paths.document, r.relative_path);
      if (!f.exists) {
        logger.warn('backup.reward_file_missing');
        continue;
      }
      const src = fileSource(f);
      sources.push(src);
      rewardInputs.push({ name: `rewards/${r.counter_id}/${f.name}`, source: src });
    }
    const manifest: BackupManifest = {
      format: 'counter-backup',
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: new Date().toISOString(),
      schemaVersion: SCHEMA_VERSION,
      appVersion: Constants.expoConfig?.version ?? 'unknown',
      includesRewards: rewardInputs.length > 0,
      counts: { counters: counts.counters, entries: counts.entries, rewards: rewardInputs.length },
    };
    const dbSource = fileSource(snapshot);
    sources.push(dbSource);
    inputs.push(
      { name: BACKUP_MANIFEST_NAME, source: textSource(JSON.stringify(manifest, null, 2)) },
      { name: BACKUP_DB_NAME, source: dbSource },
      ...rewardInputs,
    );

    const sink = fileSink(out);
    try {
      await writeZip(inputs, sink, pause);
    } finally {
      sink.close();
    }
    sources.forEach((s) => s.close());
    sources.length = 0;
    removeSqliteFiles(SNAPSHOT_DB);
    complete = true;
    logger.info('backup.created', {
      counters: counts.counters,
      entries: counts.entries,
      rewards: rewardInputs.length,
      bytes: out.size,
    });

    if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
    await Sharing.shareAsync(out.uri, {
      UTI,
      mimeType: 'application/zip',
      dialogTitle: 'Save Counter backup',
    });
    return { status: 'shared', counts };
  } catch (error) {
    logger.error('backup.failed', undefined, error);
    throw new AppError('backup_failed', { cause: error });
  } finally {
    sources.forEach((s) => {
      try {
        s.close();
      } catch {
        // already closed
      }
    });
    removeSqliteFiles(SNAPSHOT_DB);
    // Never leave a partial archive behind; a complete one stays until the
    // next export so the chosen destination can finish copying it.
    if (!complete) removeFile(out);
  }
}

export type RestorePreview = {
  file: File;
  manifest: BackupManifest;
  counts: { counters: number; entries: number; rewards: number };
  entries: ZipEntryInfo[];
};

export type PickRestoreResult =
  { status: 'cancelled' } | { status: 'ready'; preview: RestorePreview };

const invalid = (reason: string) => new AppError('restore_invalid', { userMessage: reason });

/** Step 1: pick and structurally validate the archive. Nothing changes yet. */
export async function pickBackupForRestore(): Promise<PickRestoreResult> {
  const res = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return { status: 'cancelled' };
  const file = new File(res.assets[0]!.uri);
  let source: (ByteSource & { close: () => void }) | null = null;
  try {
    source = fileSource(file);
    const entries = readZipDirectory(source, RESTORE_LIMITS);
    let manifestEntry: ZipEntryInfo | undefined;
    let hasDb = false;
    for (const e of entries) {
      const kind = classifyArchivePath(e.name);
      if (kind.kind === 'invalid')
        throw invalid('This backup contains unexpected files, so it wasn’t opened.');
      if (kind.kind === 'manifest') manifestEntry = e;
      if (kind.kind === 'database') hasDb = true;
    }
    if (!manifestEntry || !hasDb) throw invalid('This file is not a complete Counter backup.');
    let raw: unknown;
    try {
      raw = JSON.parse(await readEntryText(source, manifestEntry));
    } catch {
      throw invalid('The backup manifest is damaged.');
    }
    const check = validateManifest(raw, SCHEMA_VERSION);
    if (!check.ok) throw invalid(check.reason);
    return {
      status: 'ready',
      preview: { file, manifest: check.manifest, counts: check.manifest.counts, entries },
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof ZipFormatError) throw invalid(error.message);
    logger.error('restore.read_failed', undefined, error);
    throw invalid('This file couldn’t be read as a Counter backup.');
  } finally {
    source?.close();
  }
}

/**
 * Step 2: replace the current data with the backup (D-030: replace, never
 * merge). Order: extract + migrate + validate a staged copy → safety snapshot
 * of current state → swap via the SQLite backup API → move reward files.
 * Any failure before the swap changes nothing; a failure during it rolls back
 * to the safety snapshot.
 */
export async function restoreFromBackup(
  db: ExpoAppDatabase,
  preview: RestorePreview,
): Promise<{ counters: number; entries: number }> {
  const stagingRewards = new Directory(Paths.document, 'restore-staging');
  const liveRewards = new Directory(Paths.document, 'counters');
  const safetyRewards = new Directory(Paths.document, 'counters-safety');
  let staged: SQLiteDatabase | null = null;
  let source: (ByteSource & { close: () => void }) | null = null;

  // ---- stage (nothing live is touched) ----
  let counts: { counters: number; entries: number };
  try {
    removeSqliteFiles(STAGING_DB);
    removeDir(stagingRewards);
    source = fileSource(preview.file);
    const dbEntry = preview.entries.find((e) => e.name === BACKUP_DB_NAME)!;
    const dbSink = fileSink(sqliteFile(STAGING_DB));
    try {
      await extractEntry(source, dbEntry, dbSink, pause);
    } finally {
      dbSink.close();
    }
    staged = await openDatabaseAsync(STAGING_DB, { useNewConnection: true });
    const stagedConn = wrapExpoDatabase(staged);
    await stagedConn.exec(CONNECTION_PRAGMAS);
    await migrateDatabase(stagedConn, logger);
    const check = await validateStagedDatabase(stagedConn);
    if (!check.ok) throw invalid(check.reason);
    counts = check.counts;

    const wanted = new Map(
      check.rewardPaths.map((r) => [
        `rewards/${r.counterId}/${r.relativePath.split('/').pop()}`,
        r.relativePath,
      ]),
    );
    for (const e of preview.entries) {
      const rel = wanted.get(e.name);
      if (!rel) continue; // reward files the database doesn't reference are ignored
      const sink = fileSink(new File(stagingRewards, rel));
      try {
        await extractEntry(source, e, sink, pause);
      } finally {
        sink.close();
      }
    }
  } catch (error) {
    await staged?.closeAsync().catch(() => undefined);
    removeSqliteFiles(STAGING_DB);
    removeDir(stagingRewards);
    source?.close();
    if (error instanceof AppError) throw error;
    if (error instanceof ZipFormatError) throw invalid(error.message);
    logger.error('restore.stage_failed', undefined, error);
    throw new AppError('restore_failed', { cause: error });
  }
  source.close();

  // ---- swap ----
  const safetyDest = await openDatabaseAsync(SAFETY_DB, { useNewConnection: true });
  try {
    await db.queue.enqueue(async () => {
      await backupDatabaseAsync({
        sourceDatabase: db.writeConnection.raw,
        destDatabase: safetyDest,
      });
      removeDir(safetyRewards);
      if (liveRewards.exists) liveRewards.moveSync(safetyRewards);
      try {
        await backupDatabaseAsync({
          sourceDatabase: staged!,
          destDatabase: db.writeConnection.raw,
        });
        const stagedCounters = new Directory(stagingRewards, 'counters');
        if (stagedCounters.exists) stagedCounters.moveSync(liveRewards);
      } catch (error) {
        logger.error('restore.swap_failed_rolling_back', undefined, error);
        await backupDatabaseAsync({
          sourceDatabase: safetyDest,
          destDatabase: db.writeConnection.raw,
        });
        removeDir(liveRewards);
        if (safetyRewards.exists) safetyRewards.moveSync(liveRewards);
        throw error;
      }
    });
  } catch (error) {
    throw new AppError('restore_failed', { cause: error });
  } finally {
    await safetyDest.closeAsync().catch(() => undefined);
    await staged.closeAsync().catch(() => undefined);
    removeSqliteFiles(STAGING_DB);
    removeDir(stagingRewards);
  }
  logger.info('restore.completed', { counters: counts.counters, entries: counts.entries });
  return counts;
}

/** Removes internal safety copies (used by Delete All Data). */
export function deleteSafetyCopies(): void {
  clearExportedBackups();
  removeSqliteFiles(SAFETY_DB);
  removeDir(new Directory(Paths.document, 'counters-safety'));
}
