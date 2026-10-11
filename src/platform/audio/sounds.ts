import { type AudioPlayer, setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { logger } from '../logging/logger';

const PRESS = require('../../../assets/tap-down.wav');
const RELEASE = require('../../../assets/tap-up.wav');
const BUMP = require('../../../assets/bump.wav');
const CEREMONY = require('../../../assets/ceremony.wav');

/**
 * Ported from the prototype's tuned sound model (protected behavior).
 *
 * Separate players per half. One player restarted on every press cuts itself
 * mid-decay and clicks; spreading across voices lets the tail of one ring
 * under the attack of the next. Three each covers fast tapping, and press and
 * release need their own pools because they overlap constantly. Players are
 * created once per Counter screen — never on the tap path.
 */
const TAP_VOICES = 3;
const PRESS_VOLUME = 0.6;
/** The return is quieter than the press on a real button. */
const RELEASE_VOLUME = 0.38;
/** Sits under the click: an accent on the number, not a second click. */
const BUMP_VOLUME = 0.3;
const CEREMONY_VOLUME = 0.85;
/** How long a self-contained click is "held" before its release fires. */
const CLICK_HOLD_MS = 90;

/**
 * The bump climbs a major pentatonic scale as the ring fills (0, 2, 4, 7, 9,
 * 12 semitones). Rate doubles at most — the native setter clamps to 2.0 — so
 * the top of the scale is one octave above the sample's own D5. Targetless
 * Counters stay on the root: a stable, non-percentage sound model.
 */
const BUMP_SCALE = [0, 2, 4, 7, 9, 12].map((semitones) => Math.pow(2, semitones / 12));

/**
 * expo-audio hands the shared AVAudioSession back roughly a second after one
 * of its players stops, and iOS pauses every other player on that session when
 * it does — which used to freeze the reward video. While a video reward owns
 * the screen, nothing here may make a sound.
 */
let held = false;

export function holdSounds(on: boolean): void {
  held = on;
}

/**
 * UI sounds obey the ringer switch and mix with the user's music. expo-video
 * forces `.playback` while a clip runs and never puts it back, so this is
 * re-applied before each ceremony, on dismiss, and when the reel unmounts.
 */
export function applyAudioMode(): void {
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch((err) =>
    logger.warn('audio.mode_failed', undefined, err),
  );
}

export type Sounds = {
  playPress: () => void;
  playRelease: () => void;
  /** `progress` 0..1 toward target picks the note; targetless passes 0. */
  playBump: (progress?: number) => void;
  playClick: () => void;
  playCeremony: () => void;
};

export function useSounds(): Sounds {
  // Fixed count, so hook order is stable.
  const press0 = useAudioPlayer(PRESS);
  const press1 = useAudioPlayer(PRESS);
  const press2 = useAudioPlayer(PRESS);
  const bump0 = useAudioPlayer(BUMP);
  const bump1 = useAudioPlayer(BUMP);
  const bump2 = useAudioPlayer(BUMP);
  const rel0 = useAudioPlayer(RELEASE);
  const rel1 = useAudioPlayer(RELEASE);
  const rel2 = useAudioPlayer(RELEASE);
  const ceremony = useAudioPlayer(CEREMONY);

  const presses = useMemo(() => [press0, press1, press2], [press0, press1, press2]);
  const releases = useMemo(() => [rel0, rel1, rel2], [rel0, rel1, rel2]);
  const bumps = useMemo(() => [bump0, bump1, bump2], [bump0, bump1, bump2]);
  const nextPress = useRef(0);
  const nextRelease = useRef(0);
  const nextBump = useRef(0);

  useEffect(applyAudioMode, []);

  useEffect(() => {
    presses.forEach((v) => (v.volume = PRESS_VOLUME));
    releases.forEach((v) => (v.volume = RELEASE_VOLUME));
    ceremony.volume = CEREMONY_VOLUME;
    bumps.forEach((v) => {
      v.volume = BUMP_VOLUME;
      // The rate change IS the transposition: pitch correction off.
      v.shouldCorrectPitch = false;
    });
  }, [presses, releases, bumps, ceremony]);

  /** `currentTime` has no native setter; rewind through seekTo, then play. */
  const restart = useCallback((voice: AudioPlayer) => {
    if (held) return;
    voice
      .seekTo(0)
      .then(() => voice.play())
      .catch((err) => logger.debug('audio.play_failed', { error: String(err) }));
  }, []);

  const playPress = useCallback(() => {
    const voice = presses[nextPress.current]!;
    nextPress.current = (nextPress.current + 1) % TAP_VOICES;
    restart(voice);
  }, [presses, restart]);

  const playRelease = useCallback(() => {
    const voice = releases[nextRelease.current]!;
    nextRelease.current = (nextRelease.current + 1) % TAP_VOICES;
    restart(voice);
  }, [releases, restart]);

  const playBump = useCallback(
    (progress = 0) => {
      const voice = bumps[nextBump.current]!;
      nextBump.current = (nextBump.current + 1) % TAP_VOICES;
      const step = Math.floor(Math.min(0.999, Math.max(0, progress)) * BUMP_SCALE.length);
      try {
        voice.setPlaybackRate(BUMP_SCALE[step]!);
      } catch (err) {
        logger.debug('audio.pitch_failed', { error: String(err) });
      }
      restart(voice);
    },
    [bumps, restart],
  );

  const playClick = useCallback(() => {
    playPress();
    setTimeout(playRelease, CLICK_HOLD_MS);
  }, [playPress, playRelease]);

  const playCeremony = useCallback(() => restart(ceremony), [ceremony, restart]);

  return { playPress, playRelease, playBump, playClick, playCeremony };
}
