import { requireOptionalNativeModule } from 'expo';

type NativeAudioWaveform = {
  /**
   * The loudness of `count` equal slices of the sound at `uri`, scaled so the
   * loudest is 1. Decoded on the device; nothing leaves it.
   */
  peaks(uri: string, count: number): Promise<number[]>;
};

/**
 * Reads a sound's waveform for the trim screen (D-057). Absent in tests and
 * anywhere the native module isn't built in; callers draw a flat timeline.
 */
export const AudioWaveformNative =
  requireOptionalNativeModule<NativeAudioWaveform>('CounterAudioWaveform');
