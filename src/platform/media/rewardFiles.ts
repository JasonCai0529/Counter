import { createAudioPlayer } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import type { AppDatabase } from '../../data/database/writeQueue';
import {
  clearLegacyGlobalReward,
  getLegacyGlobalReward,
  listCounterIdsWithoutReward,
} from '../../data/repositories/legacyRewardRepository';
import { removeReward, saveReward } from '../../data/repositories/rewardRepository';
import { newId } from '../../domain/progress/ids';
import {
  type AudioClip,
  canTrim,
  checkAudio,
  fitClip,
  checkVideo,
  type CounterReward,
  type RewardKind,
  rewardDirectory,
  rewardRelativePath,
} from '../../domain/reward/types';
import { AppError } from '../../shared/errors/AppError';
import { logger } from '../logging/logger';

/** A picked sound long enough to trim, waiting for the user to choose the part that plays. */
export type StagedSound = {
  id: string;
  /** The picker's cache copy; Counter's own copy is made only on save. */
  uri: string;
  name: string;
  durationMs: number;
};

export type RewardPickResult =
  | { status: 'saved'; reward: CounterReward }
  | { status: 'trim'; sound: StagedSound }
  | { status: 'cancelled' }
  | { status: 'rejected'; reason: string };

/**
 * Sounds waiting in the trim screen, by id. Memory only: if the app is
 * closed meanwhile, the pick is simply forgotten (the previous reward was
 * never touched) and the OS clears the cache copy.
 */
const staged = new Map<string, StagedSound>();

export function getStagedSound(id: string): StagedSound | null {
  return staged.get(id) ?? null;
}

/** Forgets a staged sound and deletes the picker's copy. */
export function discardStagedSound(id: string): void {
  const sound = staged.get(id);
  staged.delete(id);
  if (sound) deleteQuietly(new File(sound.uri), 'reward.staged_cleanup_failed');
}

/** Saves a staged sound as the Counter's reward, playing `clip` (null: the whole sound). */
export async function installStagedSound(
  db: AppDatabase,
  counterId: string,
  id: string,
  clip: AudioClip | null,
): Promise<RewardPickResult> {
  const sound = staged.get(id);
  if (!sound)
    return { status: 'rejected', reason: 'That sound is no longer available. Choose it again.' };
  try {
    return await install(db, counterId, sound.uri, 'audio', sound.name, sound.durationMs, clip);
  } finally {
    discardStagedSound(id);
  }
}

export function rewardFile(relativePath: string): File {
  return new File(Paths.document, relativePath);
}

export function counterRewardDirectory(counterId: string): Directory {
  return new Directory(Paths.document, rewardDirectory(counterId));
}

function extensionOf(uri: string, fallback: string): string {
  const m = /\.([A-Za-z0-9]{1,5})(?:\?.*)?$/.exec(uri);
  return m ? `.${m[1]!.toLowerCase()}` : fallback;
}

function safeSize(file: File): number {
  try {
    return file.exists ? file.size : 0;
  } catch {
    return 0;
  }
}

function deleteQuietly(file: File, event: string) {
  try {
    if (file.exists) file.delete();
  } catch (error) {
    logger.warn(event, undefined, error);
  }
}

/** Loads the file just far enough to read its duration, then discards it. */
export async function probeAudioDurationMs(uri: string): Promise<number | null> {
  const probe = createAudioPlayer({ uri });
  try {
    for (let i = 0; i < 40; i++) {
      if (probe.isLoaded && probe.duration > 0) return probe.duration * 1000;
      await new Promise((r) => setTimeout(r, 50));
    }
    return null;
  } finally {
    probe.remove();
  }
}

/**
 * Safe replacement (docs/05): copy and validate the new file first, then
 * update the database, and only then remove the old file. Any failure before
 * the DB update leaves the previous reward intact and removes the new copy.
 */
async function install(
  db: AppDatabase,
  counterId: string,
  sourceUri: string,
  kind: RewardKind,
  originalName: string,
  durationMs: number | null,
  clip: AudioClip | null = null,
): Promise<RewardPickResult> {
  const dir = counterRewardDirectory(counterId);
  const relativePath = rewardRelativePath(
    counterId,
    newId(),
    extensionOf(sourceUri, kind === 'video' ? '.mp4' : '.m4a'),
    kind,
  );
  const dest = rewardFile(relativePath);
  try {
    if (!dir.exists) dir.create({ intermediates: true });
    // Pickers hand back cache URIs the OS may purge: keep our own copy.
    await new File(sourceUri).copy(dest);
    const bytes = safeSize(dest);
    if (bytes <= 0) throw new Error('copy produced no readable file');
    const check = kind === 'video' ? checkVideo(bytes, durationMs) : checkAudio(bytes, durationMs);
    if (!check.ok) {
      deleteQuietly(dest, 'reward.cleanup_failed');
      return { status: 'rejected', reason: check.reason };
    }
    const now = Date.now();
    const reward: CounterReward = {
      counterId,
      kind,
      relativePath,
      // Only kept for display; never used as a path.
      originalName: originalName.slice(0, 120),
      bytes,
      durationMs: durationMs != null ? Math.round(durationMs) : null,
      clip: kind === 'audio' && clip && durationMs != null ? fitClip(clip, durationMs) : null,
      addedAt: now,
      updatedAt: now,
    };
    const previous = await saveReward(db, reward);
    if (previous && previous.relativePath !== relativePath) {
      deleteQuietly(rewardFile(previous.relativePath), 'reward.old_cleanup_failed');
    }
    logger.info('reward.installed', { kind, bytes });
    return { status: 'saved', reward };
  } catch (error) {
    deleteQuietly(dest, 'reward.cleanup_failed');
    logger.error('reward.install_failed', { kind }, error);
    throw new AppError('reward_install_failed', { cause: error });
  }
}

/**
 * The system photo picker (PHPicker) returns only the chosen item and needs
 * no library-wide permission.
 */
export async function pickVideoReward(
  db: AppDatabase,
  counterId: string,
): Promise<RewardPickResult> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: false,
    allowsEditing: false,
    quality: 1,
    exif: false,
  });
  if (res.canceled || !res.assets?.length) return { status: 'cancelled' };
  const asset = res.assets[0]!;
  const durationMs = asset.duration ?? null;
  // Cheap pre-check before copying; the copy on disk is re-checked after.
  const pre = checkVideo(asset.fileSize ?? 0, durationMs);
  if (!pre.ok) return { status: 'rejected', reason: pre.reason };
  return install(db, counterId, asset.uri, 'video', asset.fileName ?? 'Video', durationMs);
}

export async function pickAudioReward(
  db: AppDatabase,
  counterId: string,
): Promise<RewardPickResult> {
  const res = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return { status: 'cancelled' };
  const asset = res.assets[0]!;
  const durationMs = await probeAudioDurationMs(asset.uri);
  const pre = checkAudio(asset.size ?? 0, durationMs);
  if (!pre.ok) {
    deleteQuietly(new File(asset.uri), 'reward.staged_cleanup_failed');
    return { status: 'rejected', reason: pre.reason };
  }
  const name = asset.name || 'Audio';
  if (durationMs != null && canTrim(durationMs)) {
    // Long enough to trim: the user chooses the part that plays before anything is saved.
    const sound: StagedSound = { id: newId(), uri: asset.uri, name, durationMs };
    staged.set(sound.id, sound);
    return { status: 'trim', sound };
  }
  return install(db, counterId, asset.uri, 'audio', name, durationMs);
}

export async function removeCounterReward(db: AppDatabase, counterId: string): Promise<void> {
  const previous = await removeReward(db, counterId);
  if (previous) deleteQuietly(rewardFile(previous.relativePath), 'reward.remove_cleanup_failed');
}

/** Best-effort cleanup after a Counter is deleted. */
export function deleteCounterRewardFiles(counterId: string): void {
  try {
    const dir = new Directory(Paths.document, `counters/${counterId}`);
    if (dir.exists) dir.delete();
  } catch (error) {
    logger.warn('reward.dir_cleanup_failed', undefined, error);
  }
}

export function deleteAllRewardFiles(): void {
  try {
    const dir = new Directory(Paths.document, 'counters');
    if (dir.exists) dir.delete();
  } catch (error) {
    logger.warn('reward.all_cleanup_failed', undefined, error);
  }
}

/** Playable URI, or null when the file is missing (the Counter stays usable). */
export function playableRewardUri(reward: CounterReward | null): string | null {
  if (!reward) return null;
  try {
    const file = rewardFile(reward.relativePath);
    if (file.exists && file.size > 0) return file.uri;
  } catch (error) {
    logger.warn('reward.resolve_failed', { kind: reward.kind }, error);
    return null;
  }
  logger.warn('reward.missing', { kind: reward.kind });
  return null;
}

export function isRewardFilePresent(reward: CounterReward): boolean {
  return playableRewardUri(reward) != null;
}

/**
 * docs/06 step 10: the prototype's single global clip becomes an independent
 * copy for each Counter. Runs after the schema migration has committed, so a
 * media failure can never touch progress. The legacy row is cleared once every
 * Counter has been handled (or the source no longer exists).
 */
export async function migrateLegacyGlobalReward(db: AppDatabase): Promise<void> {
  const legacy = await getLegacyGlobalReward(db.read);
  if (!legacy) return;
  const marker = '/Documents/';
  const at = legacy.uri.indexOf(marker);
  const source =
    at >= 0
      ? new File(Paths.document, decodeURIComponent(legacy.uri.slice(at + marker.length)))
      : null;
  if (!source || !source.exists) {
    logger.warn('migration.legacy_reward_missing');
    await clearLegacyGlobalReward(db);
    return;
  }
  const ids = await listCounterIdsWithoutReward(db.read);
  let failures = 0;
  for (const counterId of ids) {
    try {
      const result = await install(
        db,
        counterId,
        source.uri,
        legacy.kind,
        legacy.name,
        legacy.durationMs,
      );
      if (result.status !== 'saved') failures += 1;
    } catch {
      failures += 1;
    }
  }
  logger.info('migration.legacy_reward_copied', { counters: ids.length, failures });
  if (failures === 0) await clearLegacyGlobalReward(db);
}
