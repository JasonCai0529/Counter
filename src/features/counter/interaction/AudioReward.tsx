import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../shared/components/Text';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AUDIO_MAX_MS } from '../../../domain/reward/types';
import { createStyles, FONT, withAlpha } from '../../../shared/theme';
import { CounterParticles } from './CounterParticles';

/** Backstop: if the end event never arrives, the reward still lets go. */
const GRACE_MS = 1500;
/** Leaving fades the sound out over this long rather than cutting it (a trimmed part ends mid-song). */
const FADE_MS = 400;
const FADE_STEPS = 10;
/** The burst re-fires on this beat, so the clip stays a celebration. */
const BURST_EVERY_MS = 1400;
/** One value drives the arc: 0 off-stage, 1 resting, 2 thrown clear. */
const OFF = 0;
const REST = 1;
const GONE = 2;
const ENTER_SPRING = { damping: 13, stiffness: 165, mass: 0.85 };
const EXIT_MS = 420;
const COVER_IN_MS = 260;
const FRAME_IN_DELAY = 200;
const COVER_OUT_MS = 260;
const COVER_OUT_DELAY = 240;
const BURST_DELAY = FRAME_IN_DELAY + 200;

function arcStyle(p: number) {
  'worklet';
  return {
    opacity: interpolate(p, [OFF, REST, GONE], [0, 1, 0]),
    transform: [
      { translateX: interpolate(p, [OFF, REST, GONE], [-46, 0, 104]) },
      { translateY: interpolate(p, [OFF, REST, GONE], [86, 0, -168]) },
      { rotate: `${interpolate(p, [OFF, REST, GONE], [-13, 0, 22])}deg` },
      { scale: interpolate(p, [OFF, REST, GONE], [0.78, 1, 0.66]) },
    ],
  };
}

/**
 * Audio reward (ported from the prototype's CeremonyMediaOverlay; its dead
 * video variant was not carried over — video uses CeremonyReel). The ground
 * lands first, then the frame arrives on a single arc and leaves along it.
 */
export function AudioReward({ uri, name, startMs, endMs, onDone, reduceMotion }: { uri: string; name: string; startMs: number; endMs: number | null; onDone: () => void; reduceMotion: boolean }) {
  const styles = useStyles();
  const [leaving, setLeaving] = useState(false);
  const exited = useRef(false);
  const leave = useCallback(() => setLeaving(true), []);
  const onExited = useCallback(() => {
    if (exited.current) return;
    exited.current = true;
    onDone();
  }, [onDone]);

  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const started = useRef(false);
  const cover = useSharedValue(0);
  const burst = useSharedValue(0);
  const phase = useSharedValue(OFF);

  /** How long the part that plays lasts; an unknown end falls back to the longest sound allowed. */
  const lengthMs = endMs != null ? Math.max(0, endMs - startMs) : AUDIO_MAX_MS;

  useEffect(() => {
    // A trimmed sound starts partway in (D-057); its end is timed from the moment it starts.
    let end: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      player.play();
      started.current = true;
      if (endMs != null) end = setTimeout(leave, lengthMs);
    };
    if (startMs > 0) {
      player.seekTo(startMs / 1000).then(start, start);
    } else {
      start();
    }
    return () => clearTimeout(end);
  }, [player, startMs, endMs, lengthMs, leave]);

  useEffect(() => {
    if (started.current && status?.didJustFinish) leave();
  }, [status?.didJustFinish, leave]);

  useEffect(() => {
    if (!leaving) return;
    let step = 0;
    const from = player.volume;
    const id = setInterval(() => {
      step += 1;
      if (step >= FADE_STEPS) {
        clearInterval(id);
        player.pause();
      } else {
        player.volume = from * (1 - step / FADE_STEPS);
      }
    }, FADE_MS / FADE_STEPS);
    return () => clearInterval(id);
  }, [leaving, player]);

  useEffect(() => {
    const t = setTimeout(leave, lengthMs + GRACE_MS);
    return () => clearTimeout(t);
  }, [lengthMs, leave]);

  useEffect(() => {
    cover.value = withTiming(1, { duration: reduceMotion ? 0 : COVER_IN_MS, easing: Easing.out(Easing.quad) });
    phase.value = reduceMotion ? REST : withDelay(FRAME_IN_DELAY, withSpring(REST, ENTER_SPRING));
  }, [cover, phase, reduceMotion]);

  useEffect(() => {
    if (leaving || reduceMotion) return;
    const pop = () => {
      burst.value = 0;
      burst.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
    };
    let id: ReturnType<typeof setInterval> | undefined;
    const first = setTimeout(() => {
      pop();
      id = setInterval(pop, BURST_EVERY_MS);
    }, BURST_DELAY);
    return () => {
      clearTimeout(first);
      if (id) clearInterval(id);
    };
  }, [leaving, burst, reduceMotion]);

  useEffect(() => {
    if (!leaving) return;
    phase.value = withTiming(GONE, { duration: reduceMotion ? 0 : EXIT_MS, easing: Easing.in(Easing.cubic) });
    cover.value = withDelay(
      reduceMotion ? 0 : COVER_OUT_DELAY,
      withTiming(0, { duration: reduceMotion ? 120 : COVER_OUT_MS }, (done) => {
        if (done) runOnJS(onExited)();
      }),
    );
  }, [leaving, onExited, phase, cover, reduceMotion]);

  const frameStyle = useAnimatedStyle(() => arcStyle(phase.value));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  const captionStyle = useAnimatedStyle(() => ({ opacity: interpolate(phase.value, [0.6, REST, 1.3], [0, 1, 0]) }));

  const played = lengthMs > 0 ? Math.min(1, Math.max(0, ((status?.currentTime ?? 0) * 1000 - startMs) / lengthMs)) : 0;

  return (
    <Modal visible transparent animationType="none" onRequestClose={leave}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={styles.hit} onPress={leave} accessibilityRole="button" accessibilityLabel="Skip reward sound">
          <View style={styles.center}>
            <View style={styles.burstLayer} pointerEvents="none">
              <CounterParticles progress={burst} />
            </View>
            <Animated.View style={[styles.frame, frameStyle]}>
              <View style={styles.matte}>
                <View style={styles.audio}>
                  <Text style={styles.audioName} numberOfLines={3}>
                    {name}
                  </Text>
                  <View style={styles.track}>
                    <View style={[styles.trackFill, { width: `${played * 100}%` }]} />
                  </View>
                </View>
              </View>
            </Animated.View>
          </View>
          <Animated.Text style={[styles.caption, captionStyle]}>Tap to skip</Animated.Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const FRAME = 26;
const useStyles = createStyles(({ color, progress }) => ({
  backdrop: { flex: 1, backgroundColor: color.mediaScrim },
  hit: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  center: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  burstLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: '92%',
    aspectRatio: 1,
    maxHeight: '72%',
    borderRadius: FRAME,
    borderWidth: 1.5,
    borderColor: withAlpha(progress.ramp[progress.ramp.length - 1]!, 0.55),
    padding: 4,
    backgroundColor: color.backPanel,
    shadowColor: progress.ramp[progress.ramp.length - 1],
    shadowOpacity: 0.34,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  matte: { flex: 1, borderRadius: FRAME - 7, overflow: 'hidden', backgroundColor: '#040705', alignItems: 'center', justifyContent: 'center' },
  audio: { width: '100%', paddingHorizontal: 26, gap: 20, alignItems: 'center' },
  audioName: { color: color.onScrim, fontSize: 21, fontWeight: '700', textAlign: 'center', lineHeight: 28 },
  track: { width: '100%', height: 4, borderRadius: 2, backgroundColor: withAlpha(color.onScrim, 0.18), overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 2, backgroundColor: progress.ramp[progress.ramp.length - 1] },
  caption: { fontFamily: FONT.display, color: withAlpha(color.onScrim, 0.6), fontSize: 13, fontWeight: '600' },
}));
