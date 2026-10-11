export type RewardKind = 'audio' | 'video';

export type CounterReward = {
  counterId: string;
  kind: RewardKind;
  /** Relative to the app's document directory, e.g. counters/<id>/reward/<file>. */
  relativePath: string;
  originalName: string;
  bytes: number;
  durationMs: number | null;
  addedAt: number;
  updatedAt: number;
};

export const VIDEO_MAX_BYTES = 25 * 1024 * 1024;
export const VIDEO_MAX_MS = 30_000;
export const AUDIO_MAX_MS = 15_000;
/** Audio has no stated byte limit; this guards against absurd files. */
export const AUDIO_MAX_BYTES = 20 * 1024 * 1024;

const SAFE_EXT = /^\.[a-z0-9]{1,5}$/;

export function rewardDirectory(counterId: string): string {
  return `counters/${counterId}/reward`;
}

/**
 * Internal filenames are generated: original names and Counter titles never
 * become filesystem paths (docs/08). Only a short, sanitised extension survives.
 */
export function rewardRelativePath(
  counterId: string,
  generatedId: string,
  ext: string,
  kind: RewardKind,
): string {
  const lower = ext.toLowerCase();
  const safe = SAFE_EXT.test(lower) ? lower : kind === 'video' ? '.mp4' : '.m4a';
  return `${rewardDirectory(counterId)}/${generatedId}${safe}`;
}

export type RewardCheck = { ok: true } | { ok: false; reason: string };

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function checkVideo(bytes: number, durationMs: number | null): RewardCheck {
  if (bytes > VIDEO_MAX_BYTES) {
    return {
      ok: false,
      reason: `That video is ${mb(bytes)}. The limit is ${mb(VIDEO_MAX_BYTES)} — try a shorter clip.`,
    };
  }
  if (durationMs != null && durationMs > VIDEO_MAX_MS + 250) {
    return {
      ok: false,
      reason: `That video runs ${secs(durationMs)}. The limit is ${secs(VIDEO_MAX_MS)}.`,
    };
  }
  return { ok: true };
}

export function checkAudio(bytes: number, durationMs: number | null): RewardCheck {
  if (durationMs == null) return { ok: false, reason: 'That file couldn’t be read as audio.' };
  if (durationMs > AUDIO_MAX_MS + 250) {
    return {
      ok: false,
      reason: `That clip runs ${secs(durationMs)}. The limit is ${secs(AUDIO_MAX_MS)} — trim it and try again.`,
    };
  }
  if (bytes > AUDIO_MAX_BYTES) {
    return { ok: false, reason: `That audio file is ${mb(bytes)}, which is too large.` };
  }
  return { ok: true };
}
