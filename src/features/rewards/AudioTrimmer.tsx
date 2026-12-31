import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { type AudioClip, clipLengthsFor, clockText, fitClip } from '../../domain/reward/types';
import { loadWaveform, WAVEFORM_STEP_MS } from '../../platform/audio/waveform';
import { Icon, PrimaryButton, SecondaryButton, SegmentedChoice } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import {
  createStyles,
  radius,
  SCREEN_PADDING,
  space,
  useTheme,
  withAlpha,
} from '../../shared/theme';

/** The selection window's share of the timeline's width; the rest shows what's around it. */
const WINDOW_SHARE = 0.68;
const TIMELINE_H = 76;
/** Bars are never drawn closer than this; long sounds group several values per bar. */
const MIN_BAR_STEP = 4;
/** Each strip of bars is drawn on its own canvas, so a ten-minute timeline never needs one huge one. */
const STRIP_PX = 1024;
/** Playback restarts from the new start this long after the timeline stops moving. */
const SETTLE_MS = 180;
/** VoiceOver moves the part this far per swipe. */
const NUDGE_MS = 5_000;
/** Drawn when the waveform can't be read: an even timeline still shows where you are. */
const FLAT = 0.35;

type Length = 'full' | `${number}`;

const lengthLabel = (ms: number) => (ms >= 60_000 ? `${ms / 60_000} min` : `${ms / 1000} s`);

/** Bars as one path per strip: x positions in points, heights 0–1. */
function useStrips(
  peaks: number[] | null,
  durationMs: number,
  pxPerMs: number,
): { left: number; width: number; d: string }[] {
  return useMemo(() => {
    const values = peaks ?? [];
    const steps = Math.max(1, Math.ceil(durationMs / WAVEFORM_STEP_MS));
    const group = Math.max(1, Math.ceil(MIN_BAR_STEP / (WAVEFORM_STEP_MS * pxPerMs)));
    const step = group * WAVEFORM_STEP_MS * pxPerMs;
    const bar = Math.max(1.5, step * 0.55);
    const total = durationMs * pxPerMs;
    const strips: { left: number; width: number; d: string[] }[] = [];
    for (let i = 0; i < steps; i += group) {
      let v = peaks ? 0 : FLAT;
      for (let j = i; j < Math.min(steps, i + group); j++) v = Math.max(v, values[j] ?? 0);
      const x = (i / group) * step;
      const h = Math.max(3, Math.pow(v, 0.7) * (TIMELINE_H - 12));
      const k = Math.floor(x / STRIP_PX);
      while (strips.length <= k) {
        const left = strips.length * STRIP_PX;
        strips.push({ left, width: Math.min(STRIP_PX, total - left), d: [] });
      }
      const lx = x - k * STRIP_PX;
      const y = (TIMELINE_H - h) / 2;
      strips[k]!.d.push(
        `M${lx.toFixed(1)} ${y.toFixed(1)}h${bar.toFixed(1)}v${h.toFixed(1)}h-${bar.toFixed(1)}Z`,
      );
    }
    return strips.map((s) => ({ left: s.left, width: Math.max(1, s.width), d: s.d.join('') }));
  }, [peaks, durationMs, pxPerMs]);
}

/**
 * Choose the part of a sound that plays as a reward (D-057), like trimming
 * music for a story: the whole sound, or 15 s, 30 s, 45 s or 1 min of it.
 * The waveform slides under a fixed window; the window's part loops while
 * you look for the right moment.
 */
export function AudioTrimmer({
  uri,
  name,
  durationMs,
  initialClip,
  saveLabel,
  busy,
  message,
  onSave,
  onCancel,
}: {
  uri: string;
  name: string;
  durationMs: number;
  /** Null starts on the whole sound. */
  initialClip: AudioClip | null;
  saveLabel: string;
  busy: boolean;
  message: string | null;
  onSave: (clip: AudioClip | null) => void;
  onCancel: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const { width } = useWindowDimensions();
  const lengths = useMemo(() => clipLengthsFor(durationMs), [durationMs]);

  const first = initialClip && lengths.includes(initialClip.lengthMs) ? initialClip : null;
  const [length, setLength] = useState<number | null>(first?.lengthMs ?? null);
  const [startMs, setStartMs] = useState(first ? fitClip(first, durationMs).startMs : 0);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);

  const trackW = width - SCREEN_PADDING * 2;
  const windowW = length == null ? trackW : Math.round(trackW * WINDOW_SHARE);
  const side = (trackW - windowW) / 2;
  const pxPerMs = length == null ? trackW / durationMs : windowW / length;
  const lengthMs = length ?? durationMs;
  const strips = useStrips(peaks, durationMs, pxPerMs);

  useEffect(() => {
    let live = true;
    loadWaveform(uri, durationMs).then((p) => {
      if (!live) return;
      setPeaks(p);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [uri, durationMs]);

  // Preview: the window's part plays and loops; the whole sound plays once.
  const player = useAudioPlayer({ uri });
  const playhead = useSharedValue(0);
  const loop = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wantPlay = useRef(true);
  const dragging = useRef(false);
  /** What the preview plays, kept in step by the handlers that change it. */
  const current = useRef({ startMs, lengthMs, full: length == null });

  const stop = useCallback(() => {
    clearTimeout(loop.current);
    cancelAnimation(playhead);
    player.pause();
    setPlaying(false);
  }, [player, playhead]);

  const play = useCallback(() => {
    // Each pass reads the latest start, so a loop picks up a moved window.
    const pass = () => {
      clearTimeout(loop.current);
      const { startMs: from, lengthMs: len, full } = current.current;
      player.seekTo(from / 1000).then(
        () => {
          player.play();
          playhead.set(0);
          playhead.set(withTiming(1, { duration: len, easing: Easing.linear }));
          loop.current = setTimeout(() => (full ? stop() : pass()), len);
        },
        () => stop(),
      );
    };
    setPlaying(true);
    pass();
  }, [player, playhead, stop]);

  useEffect(() => {
    if (wantPlay.current) play();
    return () => {
      clearTimeout(loop.current);
      clearTimeout(settle.current);
    };
    // Starts once on open; later restarts come from the controls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scroll = useRef<ScrollView>(null);
  const scrollTo = useCallback(
    (ms: number) => scroll.current?.scrollTo({ x: ms * pxPerMs, animated: false }),
    [pxPerMs],
  );

  // When the scale changes (a new length), the timeline follows the start.
  useEffect(() => {
    scrollTo(current.current.startMs);
  }, [scrollTo]);

  /** A new length keeps the start where it was, fitted inside the sound. */
  const chooseLength = (next: number | null) => {
    const fitted = next == null ? 0 : fitClip({ startMs, lengthMs: next }, durationMs).startMs;
    setLength(next);
    setStartMs(fitted);
    current.current = { startMs: fitted, lengthMs: next ?? durationMs, full: next == null };
    if (wantPlay.current) play();
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (length == null) return;
    const next = fitClip(
      { startMs: e.nativeEvent.contentOffset.x / pxPerMs, lengthMs: length },
      durationMs,
    ).startMs;
    setStartMs(next);
    current.current = { ...current.current, startMs: next };
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (!dragging.current && wantPlay.current) play();
    }, SETTLE_MS);
  };

  const nudge = (by: number) => {
    if (length == null) return;
    const next = fitClip({ startMs: startMs + by, lengthMs: length }, durationMs).startMs;
    setStartMs(next);
    current.current = { ...current.current, startMs: next };
    scrollTo(next);
    if (wantPlay.current) play();
  };

  const toggle = () => {
    wantPlay.current = !playing;
    if (playing) stop();
    else play();
  };

  const playheadStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: playhead.get() * Math.max(0, windowW - 2) }],
  }));

  const clip: AudioClip | null = length == null ? null : { startMs, lengthMs: length };
  const range = `${clockText(startMs)} – ${clockText(startMs + lengthMs)}`;
  const options: { value: Length; label: string }[] = [
    { value: 'full', label: 'Full' },
    ...lengths.map((l) => ({ value: `${l}` as Length, label: lengthLabel(l) })),
  ];

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.range} accessibilityLiveRegion="polite" testID="trim-range">
          {length == null ? `Whole sound, ${clockText(durationMs)}` : range}
        </Text>
        <Text style={styles.sub}>
          {length == null
            ? 'Plays from the start to the end.'
            : `${lengthLabel(length)} of ${clockText(durationMs)}`}
        </Text>
      </View>

      <View
        style={styles.overview}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.overviewPart,
            {
              left: (startMs / durationMs) * trackW,
              width: Math.max(4, (lengthMs / durationMs) * trackW),
            },
          ]}
        />
      </View>

      <View
        style={styles.timeline}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Part that plays"
        accessibilityValue={{ text: length == null ? 'The whole sound' : `From ${range}` }}
        accessibilityActions={
          length == null
            ? []
            : [
                { name: 'increment', label: 'Later' },
                { name: 'decrement', label: 'Earlier' },
              ]
        }
        onAccessibilityAction={(e) =>
          nudge(e.nativeEvent.actionName === 'increment' ? NUDGE_MS : -NUDGE_MS)
        }
        testID="trim-timeline"
      >
        <ScrollView
          ref={scroll}
          horizontal
          scrollEnabled={length != null}
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: startMs * pxPerMs, y: 0 }}
          contentContainerStyle={{
            paddingHorizontal: side,
            width: durationMs * pxPerMs + side * 2,
          }}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onScrollBeginDrag={() => {
            dragging.current = true;
            clearTimeout(loop.current);
            cancelAnimation(playhead);
            player.pause();
          }}
          onScrollEndDrag={() => {
            dragging.current = false;
            clearTimeout(settle.current);
            settle.current = setTimeout(() => {
              if (wantPlay.current) play();
            }, SETTLE_MS);
          }}
          testID="trim-scroll"
        >
          <View style={{ width: durationMs * pxPerMs, height: TIMELINE_H }}>
            {strips.map((s) => (
              <Svg
                key={s.left}
                width={s.width}
                height={TIMELINE_H}
                style={{ position: 'absolute', left: s.left, top: 0 }}
              >
                <Path d={s.d} fill={loading ? color.textMuted : color.accent} />
              </Svg>
            ))}
          </View>
        </ScrollView>
        {side > 0 ? (
          <>
            <View pointerEvents="none" style={[styles.mask, { left: 0, width: side }]} />
            <View pointerEvents="none" style={[styles.mask, { right: 0, width: side }]} />
          </>
        ) : null}
        <View pointerEvents="none" style={[styles.window, { left: side, width: windowW }]}>
          {playing ? <Animated.View style={[styles.playhead, playheadStyle]} /> : null}
        </View>
      </View>

      <Text style={styles.hint}>
        {length == null
          ? 'Or choose a length to pick the part that plays.'
          : 'Slide the waveform to choose the part that plays when you reach your target.'}
      </Text>

      <View style={styles.controls}>
        <Pressable
          onPress={toggle}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause preview' : 'Play preview'}
          testID="trim-play"
        >
          <Icon name={playing ? 'pause' : 'play'} size={22} tint={color.onAccent} />
        </Pressable>
        <View style={styles.lengths}>
          <SegmentedChoice
            options={options}
            value={length == null ? 'full' : (`${length}` as Length)}
            onChange={(v) => chooseLength(v === 'full' ? null : Number(v))}
            accessibilityLabel="How much of the sound plays"
          />
        </View>
      </View>

      {message ? (
        <Text style={styles.message} accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <PrimaryButton
          label={saveLabel}
          onPress={() => onSave(clip)}
          busy={busy}
          testID="trim-save"
        />
        <SecondaryButton label="Cancel" onPress={onCancel} disabled={busy} testID="trim-cancel" />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  root: { gap: space.md },
  head: { gap: 2 },
  name: { ...type.secondary, fontWeight: '600' },
  range: {
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  sub: { ...type.secondary },
  overview: {
    height: 4,
    borderRadius: 2,
    backgroundColor: withAlpha(color.textMuted, 0.25),
  },
  overviewPart: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 2,
    backgroundColor: color.accent,
  },
  timeline: {
    height: TIMELINE_H,
    borderRadius: radius.control,
    backgroundColor: color.card,
    overflow: 'hidden',
  },
  mask: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: withAlpha(color.card, 0.72),
  },
  window: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderWidth: 2.5,
    borderColor: color.accent,
    borderRadius: radius.control,
  },
  playhead: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    width: 2,
    borderRadius: 1,
    backgroundColor: color.textPrimary,
  },
  hint: { ...type.secondary, fontSize: 14 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  play: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  lengths: { flex: 1 },
  message: { ...type.secondary, color: color.destructive },
  actions: { gap: space.sm, marginTop: space.sm },
}));
