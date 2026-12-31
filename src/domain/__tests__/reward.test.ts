import {
  AUDIO_MAX_BYTES,
  canTrim,
  checkAudio,
  checkVideo,
  clipLengthsFor,
  clockText,
  fitClip,
  playWindow,
  VIDEO_MAX_BYTES,
} from '../reward/types';

const MB = 1024 * 1024;

describe('reward limits (D-057)', () => {
  it('takes videos up to 50 MB and 30 seconds', () => {
    expect(VIDEO_MAX_BYTES).toBe(50 * MB);
    expect(checkVideo(49 * MB, 29_000).ok).toBe(true);
    expect(checkVideo(51 * MB, 10_000).ok).toBe(false);
    expect(checkVideo(10 * MB, 31_000).ok).toBe(false);
  });

  it('takes sounds up to 10 minutes and 50 MB', () => {
    expect(AUDIO_MAX_BYTES).toBe(50 * MB);
    expect(checkAudio(20 * MB, 9 * 60_000 + 59_000).ok).toBe(true);
    expect(checkAudio(20 * MB, 10 * 60_000).ok).toBe(true);
    expect(checkAudio(20 * MB, 10 * 60_000 + 1_000)).toEqual({
      ok: false,
      reason: 'That sound runs 10:01. Sounds can be up to 10 minutes long — choose a shorter one.',
    });
    expect(checkAudio(51 * MB, 60_000)).toEqual({
      ok: false,
      reason: 'That sound file is 51.0 MB. The limit is 50.0 MB.',
    });
    expect(checkAudio(1 * MB, null).ok).toBe(false);
  });
});

describe('trimming a sound', () => {
  it('offers only lengths shorter than the sound', () => {
    expect(clipLengthsFor(3 * 60_000)).toEqual([15_000, 30_000, 45_000, 60_000]);
    expect(clipLengthsFor(40_000)).toEqual([15_000, 30_000]);
    expect(clipLengthsFor(15_000)).toEqual([]);
    expect(canTrim(15_000)).toBe(false);
    expect(canTrim(15_001)).toBe(true);
    expect(canTrim(null)).toBe(false);
  });

  it('keeps a clip inside the sound', () => {
    expect(fitClip({ startMs: 170_000, lengthMs: 30_000 }, 180_000)).toEqual({
      startMs: 150_000,
      lengthMs: 30_000,
    });
    expect(fitClip({ startMs: -5, lengthMs: 15_000 }, 180_000)).toEqual({
      startMs: 0,
      lengthMs: 15_000,
    });
    expect(fitClip({ startMs: 0, lengthMs: 60_000 }, 40_000)).toEqual({
      startMs: 0,
      lengthMs: 40_000,
    });
  });

  it('plays the clip, or the whole sound without one', () => {
    expect(playWindow({ clip: null, durationMs: 180_000 })).toEqual({
      startMs: 0,
      endMs: 180_000,
    });
    expect(
      playWindow({ clip: { startMs: 84_000, lengthMs: 30_000 }, durationMs: 180_000 }),
    ).toEqual({ startMs: 84_000, endMs: 114_000 });
    // A clip past the end of a shorter file (a restored backup, say) is fitted.
    expect(playWindow({ clip: { startMs: 84_000, lengthMs: 30_000 }, durationMs: 60_000 })).toEqual(
      { startMs: 30_000, endMs: 60_000 },
    );
  });

  it('writes times as minutes and seconds', () => {
    expect([0, 4_400, 45_000, 84_600, 600_000].map(clockText)).toEqual([
      '0:00',
      '0:04',
      '0:45',
      '1:25',
      '10:00',
    ]);
  });
});
