import { memo, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle, type SharedValue, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { useTheme } from '../../../shared/theme';

/**
 * The signature gauge (protected; geometry ported unchanged from the
 * prototype): a 300° arc with a 60° opening, eleven ticks, the green→indigo
 * ramp revealed over a static band so the colour at any point never shifts
 * while the fill grows.
 *
 * `targetless` draws the instrument without any fill — no fabricated
 * percentage (docs/03). The pulse still answers each tap.
 *
 * `solid` (in-one-go Counters) drops the section ticks: an unbroken band
 * that is either empty or full, never filled a section at a time.
 */
export const RING_SIZE = 260;
const STROKE = 28;
const R = (RING_SIZE - STROKE) / 2;
const C = RING_SIZE / 2;

/** A round cap bulges half a stroke past the path end; angles below are the path. */
const CAP_DEG = (STROKE / 2 / R) * (180 / Math.PI);
const VISUAL_GAP = 60;
const GAP_DEG = VISUAL_GAP + 2 * CAP_DEG;
const SWEEP = 360 - GAP_DEG;
const START = -SWEEP / 2;
const END = SWEEP / 2;

/** Usable width inside the ring. */
export const RING_HOLE = RING_SIZE - STROKE * 2;
const GAP_SLOT = 48;
const TICK_W = 2.5;
/** Marks float mid-band so the arc's edges stay unbroken. */
const TICK_LEN = 12;
const SECTIONS = 12;
/** SVG has no conic gradient: flat slices overlapping by a hair. */
const SEGMENTS = 72;
const OVERLAP = 0.6;

function polar(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: C + R * Math.sin(rad), y: C - R * Math.cos(rad) };
}

function arc(from: number, to: number): string {
  const a = polar(from);
  const b = polar(to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${R} ${R} 0 ${large} 1 ${b.x} ${b.y}`;
}

const TRACK_D = arc(START, END);
const DRAWN_START = START - CAP_DEG;
const DRAWN_SWEEP = SWEEP + 2 * CAP_DEG;
const TICKS = Array.from({ length: SECTIONS - 1 }, (_, i) => {
  const deg = DRAWN_START + (DRAWN_SWEEP * (i + 1)) / SECTIONS;
  const rad = (deg * Math.PI) / 180;
  const inner = R - TICK_LEN / 2;
  const outer = R + TICK_LEN / 2;
  return {
    x1: C + inner * Math.sin(rad),
    y1: C - inner * Math.cos(rad),
    x2: C + outer * Math.sin(rad),
    y2: C - outer * Math.cos(rad),
  };
});
const GAP_MOUTH = C - R * Math.cos((END * Math.PI) / 180);
const GAP_FLOOR = C + R;
const GAP_MID = (GAP_MOUTH + GAP_FLOOR) / 2;
const SLICE_PATHS = Array.from({ length: SEGMENTS }, (_, i) => {
  const from = START + (SWEEP * i) / SEGMENTS - (i === 0 ? CAP_DEG : 0);
  const to = START + (SWEEP * (i + 1)) / SEGMENTS + (i === SEGMENTS - 1 ? CAP_DEG : OVERLAP);
  return arc(from, to);
});

/** Fill angles below are measured clockwise from 12 o'clock, like `polar`. */
const HALF = 180;

/**
 * The full green→indigo band, drawn once. It never redraws: the fill is
 * revealed by rotating clip views over static copies of it, which the GPU
 * composites. (Animating an SVG mask redrew all 72 slices on the CPU every
 * frame of the chase — the lag in fast tapping.)
 */
const GradientBand = memo(function GradientBand() {
  // Redraws only when the theme changes, never during a chase.
  const { progress: ramps } = useTheme();
  return (
    <Svg width={RING_SIZE} height={RING_SIZE}>
      {SLICE_PATHS.map((d, i) => (
        <Path key={i} d={d} stroke={ramps.at(i / (SEGMENTS - 1))} strokeWidth={STROKE} strokeLinecap="butt" fill="none" />
      ))}
    </Svg>
  );
});

/**
 * A view whose child is the static band, counter-rotated so the band stays
 * put on screen whatever its ancestors' rotation. `left`/`top` place the
 * band's box (whose centre is the ring centre) in the parent's coordinates.
 */
function BandWindow({ counter, left, top }: { counter: AnimatedStyle<ViewStyle> | ViewStyle; left: number; top: number }) {
  return (
    <Animated.View style={[styles.band, { left, top }, counter]}>
      <GradientBand />
    </Animated.View>
  );
}

/**
 * Reveals the band from START through `progress` of the sweep, exactly
 * where the old round-capped mask stroke did: a wedge built from two
 * half-plane rotations (≤ 180° each) plus a round cap disc at both ends.
 * Only transforms and opacity animate.
 */
function FillReveal({ progress }: { progress: SharedValue<number> }) {
  const sweep = useDerivedValue(() => {
    const p = progress.value;
    return (p < 0 ? 0 : p > 1 ? 1 : p) * SWEEP;
  });
  // Net rotation of every band copy must be zero: frame (START) + rotator + counter.
  const rightRot = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(sweep.value, HALF)}deg` }] }));
  const rightCounter = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-START - Math.min(sweep.value, HALF)}deg` }],
  }));
  const leftRot = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.max(0, sweep.value - HALF)}deg` }],
  }));
  const leftCounter = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-START - Math.max(0, sweep.value - HALF)}deg` }],
  }));
  const headRot = useAnimatedStyle(() => ({
    // A zero-length stroke still paints its round caps; the mask hid it below 0.0001.
    opacity: progress.value <= 0.0001 ? 0 : 1,
    transform: [{ rotate: `${sweep.value}deg` }],
  }));
  const headCounter = useAnimatedStyle(() => ({ transform: [{ rotate: `${-START - sweep.value}deg` }] }));
  const startCap = useAnimatedStyle(() => ({ opacity: progress.value <= 0.0001 ? 0 : 1 }));

  return (
    <View style={styles.frame} pointerEvents="none">
      {/* Local 0°…180°: the right half, swept by a rotating left half-plane. */}
      <View style={[styles.clip, { left: C, width: C }]}>
        <Animated.View style={[styles.rotator, { left: -C }, rightRot]}>
          <View style={[styles.clip, { left: 0, width: C }]}>
            <BandWindow counter={rightCounter} left={0} top={0} />
          </View>
        </Animated.View>
      </View>
      {/* Local 180°…300°: the left half, swept by a rotating right half-plane. */}
      <View style={[styles.clip, { left: 0, width: C }]}>
        <Animated.View style={[styles.rotator, { left: 0 }, leftRot]}>
          <View style={[styles.clip, { left: C, width: C }]}>
            <BandWindow counter={leftCounter} left={-C} top={0} />
          </View>
        </Animated.View>
      </View>
      {/* Round caps: discs that look through to the same static band. */}
      <Animated.View style={[styles.rotator, styles.capHost, startCap]}>
        <View style={styles.cap}>
          <BandWindow counter={STATIC_COUNTER} left={-CAP_LEFT} top={-CAP_TOP} />
        </View>
      </Animated.View>
      <Animated.View style={[styles.rotator, styles.capHost, headRot]}>
        <View style={styles.cap}>
          <BandWindow counter={headCounter} left={-CAP_LEFT} top={-CAP_TOP} />
        </View>
      </Animated.View>
    </View>
  );
}

type Props = {
  /** 0 to 1, already clamped by the caller. */
  progress: SharedValue<number>;
  /** Scale applied to the arc alone — the contents stay put. */
  pulse?: SharedValue<number>;
  targetless?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  /** Match whatever sits behind the ring so dashes read as cuts. */
  tickColor?: string;
  solid?: boolean;
};

export function CounterProgressRing({ progress, pulse, targetless, children, footer, tickColor, solid }: Props) {
  const { color, progress: ramps } = useTheme();
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse ? pulse.value : 1 }],
  }));

  return (
    <View style={styles.host}>
      <Animated.View style={[styles.layers, ringStyle]}>
        <Svg width={RING_SIZE} height={RING_SIZE} style={StyleSheet.absoluteFill}>
          <Path d={TRACK_D} stroke={ramps.track} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
        </Svg>
        {!targetless ? <FillReveal progress={progress} /> : null}
        {!solid ? (
          <Svg width={RING_SIZE} height={RING_SIZE} style={StyleSheet.absoluteFill}>
            {TICKS.map((t, i) => (
              <Line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={tickColor ?? color.tick} strokeWidth={TICK_W} strokeLinecap="round" />
            ))}
          </Svg>
        ) : null}
      </Animated.View>

      <View style={styles.center} pointerEvents="none">
        {children}
      </View>
      <View style={styles.gapSlot} pointerEvents="none">
        {footer}
      </View>
    </View>
  );
}

/** The cap disc sits on the centreline at local 0°, i.e. straight up in the frame. */
const CAP_LEFT = C - STROKE / 2;
const CAP_TOP = C - R - STROKE / 2;
const STATIC_COUNTER: ViewStyle = { transform: [{ rotate: `${-START}deg` }] };

const styles = StyleSheet.create({
  host: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  layers: { width: RING_SIZE, height: RING_SIZE },
  // Local frame: 0° is where the fill starts.
  frame: { ...StyleSheet.absoluteFill, transform: [{ rotate: `${START}deg` }] },
  clip: { position: 'absolute', top: 0, height: RING_SIZE, overflow: 'hidden' },
  rotator: { position: 'absolute', top: 0, width: RING_SIZE, height: RING_SIZE },
  band: { position: 'absolute', width: RING_SIZE, height: RING_SIZE },
  capHost: { left: 0 },
  cap: {
    position: 'absolute',
    left: CAP_LEFT,
    top: CAP_TOP,
    width: STROKE,
    height: STROKE,
    borderRadius: STROKE / 2,
    overflow: 'hidden',
  },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  gapSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: GAP_MID - GAP_SLOT / 2,
    height: GAP_SLOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
