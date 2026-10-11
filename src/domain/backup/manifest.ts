export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_EXTENSION = 'counterbackup';
export const BACKUP_DB_NAME = 'counter.db';
export const BACKUP_MANIFEST_NAME = 'manifest.json';

export type BackupManifest = {
  format: 'counter-backup';
  formatVersion: number;
  createdAt: string;
  schemaVersion: number;
  appVersion: string;
  includesRewards: boolean;
  counts: { counters: number; entries: number; rewards: number };
};

export type ManifestCheck = { ok: true; manifest: BackupManifest } | { ok: false; reason: string };

export function validateManifest(raw: unknown, supportedSchemaMax: number): ManifestCheck {
  if (typeof raw !== 'object' || raw == null)
    return { ok: false, reason: 'Backup manifest is missing.' };
  const m = raw as Record<string, unknown>;
  if (m.format !== 'counter-backup')
    return { ok: false, reason: 'This file is not a Counter backup.' };
  if (typeof m.formatVersion !== 'number' || !Number.isInteger(m.formatVersion)) {
    return { ok: false, reason: 'Backup manifest is damaged.' };
  }
  if (m.formatVersion > BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      reason: 'This backup was made by a newer version of Counter. Update the app, then try again.',
    };
  }
  if (
    typeof m.schemaVersion !== 'number' ||
    !Number.isInteger(m.schemaVersion) ||
    m.schemaVersion < 3
  ) {
    return { ok: false, reason: 'Backup manifest is damaged.' };
  }
  if (m.schemaVersion > supportedSchemaMax) {
    return {
      ok: false,
      reason: 'This backup was made by a newer version of Counter. Update the app, then try again.',
    };
  }
  if (
    typeof m.createdAt !== 'string' ||
    typeof m.appVersion !== 'string' ||
    typeof m.includesRewards !== 'boolean'
  ) {
    return { ok: false, reason: 'Backup manifest is damaged.' };
  }
  const counts = m.counts as Record<string, unknown> | undefined;
  if (
    !counts ||
    typeof counts.counters !== 'number' ||
    typeof counts.entries !== 'number' ||
    typeof counts.rewards !== 'number'
  ) {
    return { ok: false, reason: 'Backup manifest is damaged.' };
  }
  return { ok: true, manifest: raw as BackupManifest };
}

const REWARD_PATH = /^rewards\/([A-Za-z0-9-]{1,64})\/([A-Za-z0-9-]{1,64}\.[a-z0-9]{1,5})$/;

export type ArchivePathKind =
  | { kind: 'manifest' }
  | { kind: 'database' }
  | { kind: 'reward'; counterId: string; fileName: string }
  | { kind: 'invalid' };

/**
 * Only three shapes of path are ever accepted. Everything else — absolute
 * paths, `..`, backslashes, unexpected folders — is rejected outright rather
 * than sanitised.
 */
export function classifyArchivePath(name: string): ArchivePathKind {
  if (name === BACKUP_MANIFEST_NAME) return { kind: 'manifest' };
  if (name === BACKUP_DB_NAME) return { kind: 'database' };
  const match = REWARD_PATH.exec(name);
  if (match && !name.includes('..')) {
    return { kind: 'reward', counterId: match[1]!, fileName: match[2]! };
  }
  return { kind: 'invalid' };
}

export const RESTORE_LIMITS = {
  maxEntries: 2 + 2000,
  maxEntryBytes: 1024 * 1024 * 1024,
  maxTotalBytes: 4 * 1024 * 1024 * 1024 - 1,
};

export function backupFileName(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Counter-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.${BACKUP_EXTENSION}`;
}
