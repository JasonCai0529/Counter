import { AudioWaveformNative } from '../../../modules/audio-waveform';
import { logger } from '../logging/logger';

/** One waveform value per this many milliseconds of sound. */
export const WAVEFORM_STEP_MS = 250;

/**
 * The loudness of a sound every WAVEFORM_STEP_MS, 0–1 (D-057), or null when
 * it can't be read: the trim screen then draws an even timeline, and
 * trimming still works.
 */
export async function loadWaveform(uri: string, durationMs: number): Promise<number[] | null> {
  if (!AudioWaveformNative) return null;
  const count = Math.max(1, Math.ceil(durationMs / WAVEFORM_STEP_MS));
  try {
    return await AudioWaveformNative.peaks(uri, count);
  } catch (error) {
    logger.warn('reward.waveform_failed', undefined, error);
    return null;
  }
}
