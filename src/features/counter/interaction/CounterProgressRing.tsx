import { type ReactNode, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, G, Line, Mask, Path } from 'react-native-svg';

import { PROGRESS_TRACK, rampAt } from '../../../shared/theme';

/**
 * The signature gauge (protected; geometry ported unchanged from the
 * prototype): a 300° arc with a 60° opening, eleven ticks, the green→indigo
 * ramp revealed by an animated dash mask so the colour at any point never
 * shifts while the fill grows.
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
const ARC_LEN = 2 * Math.PI * R * (SWEEP / 360);

/** Usable width inside the ring. */
export const RING_HOLE = RING_SIZE - STROKE * 2;
const GAP_SLOT = 48;
const TICK = '#14402E';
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
const SLICES = Array.from({ length: SEGMENTS }, (_, i) => {
  const from = START + (SWEEP * i) / SEGMENTS - (i === 0 ? CAP_DEG : 0);
  const to = START + (SWEEP * (i + 1)) / SEGMENTS + (i === SEGMENTS - 1 ? CAP_DEG : OVERLAP);
  return { d: arc(from, to), color: rampAt(i / (SEGMENTS - 1)) };
});

const AnimatedPath = Animated.createAnimatedComponent(Path);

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

export function CounterProgressRing({ progress, pulse, targetless, children, footer, tickColor = TICK, solid }: Props) {
  // Unique per instance: react-native-svg Defs ids share a global registry.
  const maskId = `ringReveal${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const maskProps = useAnimatedProps(() => ({
    strokeDashoffset: ARC_LEN * (1 - progress.value),
    // A zero-length dash still paints its round caps as a dot.
    strokeOpacity: progress.value <= 0.0001 ? 0 : 1,
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse ? pulse.value : 1 }],
  }));

  return (
    <View style={styles.host}>
      <Animated.View style={ringStyle}>
        <Svg width={RING_SIZE} height={RING_SIZE}>
          {!targetless ? (
            <Defs>
              <Mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                maskContentUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={RING_SIZE}
                height={RING_SIZE}
              >
                <AnimatedPath
                  d={TRACK_D}
                  stroke="#fff"
                  strokeWidth={STROKE}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={[ARC_LEN, ARC_LEN]}
                  animatedProps={maskProps}
                />
              </Mask>
            </Defs>
          ) : null}

          <Path d={TRACK_D} stroke={PROGRESS_TRACK} strokeWidth={STROKE} strokeLinecap="round" fill="none" />

          {!targetless ? (
            <G mask={`url(#${maskId})`}>
              {SLICES.map((s, i) => (
                <Path key={i} d={s.d} stroke={s.color} strokeWidth={STROKE} strokeLinecap="butt" fill="none" />
              ))}
            </G>
          ) : null}

          {(solid ? [] : TICKS).map((t, i) => (
            <Line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={tickColor} strokeWidth={TICK_W} strokeLinecap="round" />
          ))}
        </Svg>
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

const styles = StyleSheet.create({
  host: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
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
