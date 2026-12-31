export type RewardKind = 'audio' | 'video';

export type CounterReward = {
  counterId: string;
  kind: RewardKind;
  /** Relative to the app's document directory, e.g. counters/<id>/reward/<file>. */
  relativePath: string;
  originalName: string;
  bytes: number;
  durationMs: number | null;
  /** The part of a sound that plays (D-057); null plays the whole file. Always null for video. */
  clip: AudioClip | null;
  addedAt: number;
  updatedAt: number;
};

/** A section of a sound: where it starts and how long it plays. */
export type AudioClip = { startMs: number; lengthMs: number };

export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const VIDEO_MAX_MS = 30_000;
/** Sounds up to 10 minutes; the part that plays can be trimmed (D-057). */
export const AUDIO_MAX_MS = 10 * 60_000;
/** Ten minutes of high-quality AAC or MP3 is under 25 MB; this leaves room for lossless. */
export const AUDIO_MAX_BYTES = 50 * 1024 * 1024;

/** The lengths a sound can be trimmed to, besides playing it whole. */
export const CLIP_LENGTHS_MS = [15_000, 30_000, 45_000, 60_000] as const;

/** Clip lengths shorter than the sound: trimming to its own length or more is the whole sound. */
export function clipLengthsFor(durationMs: number): number[] {
  return CLIP_LENGTHS_MS.filter((l) => l < durationMs);
}

/** A sound long enough to offer trimming at all. */
export function canTrim(durationMs: number | null): boolean {
  return durationMs != null && clipLengthsFor(durationMs).length > 0;
}

/** Keeps a clip inside the sound: never before 0, never past its end. */
export function fitClip(clip: AudioClip, durationMs: number): AudioClip {
  const lengthMs = Math.max(1, Math.min(Math.round(clip.lengthMs), durationMs));
  const startMs = Math.max(0, Math.min(Math.round(clip.startMs), durationMs - lengthMs));
  return { startMs, lengthMs };
}

/**
 * What a reward plays, in milliseconds into the file. A clip the file can't
 * hold (a backup restored with another file, say) is fitted, not dropped;
 * with an unknown duration the clip is trusted as saved.
 */
export function playWindow(reward: Pick<CounterReward, 'clip' | 'durationMs'>): {
  startMs: number;
  endMs: number | null;
} {
  const { clip, durationMs } = reward;
  if (!clip) return { startMs: 0, endMs: durationMs };
  const fitted = durationMs != null ? fitClip(clip, durationMs) : clip;
  return { startMs: fitted.startMs, endMs: fitted.startMs + fitted.lengthMs };
}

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

/** "0:45", "12:03": minutes and seconds. */
export function clockText(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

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
      reason: `That sound runs ${clockText(durationMs)}. Sounds can be up to ${AUDIO_MAX_MS / 60_000} minutes long — choose a shorter one.`,
    };
  }
  if (bytes > AUDIO_MAX_BYTES) {
    return {
      ok: false,
      reason: `That sound file is ${mb(bytes)}. The limit is ${mb(AUDIO_MAX_BYTES)}.`,
    };
  }
  return { ok: true };
}
