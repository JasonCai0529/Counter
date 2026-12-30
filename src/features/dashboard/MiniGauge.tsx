import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { useIntroRevealed } from '../intro/introGate';
import { useReduceMotion } from '../../shared/hooks/useReduceMotion';
import { useTheme } from '../../shared/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The Counter's instrument in miniature: the same 300° arc and 60° opening,
 * static (no animation at rest). Targetless gauges draw no fill — never a
 * fabricated percentage.
 */
export function MiniGauge({
  size = 92,
  fraction,
  solid,
  sweepIn = false,
  tickColor = '#FFFFFF',
  children,
}: {
  size?: number;
  fraction: number | null;
  /** No section ticks: the in-one-go band is empty or full. */
  solid?: boolean;
  /**
   * The Dashboard's one entrance: the fill sweeps up from empty as the intro
   * fades (once per launch; the caller decides). Reduce Motion: drawn full.
   */
  sweepIn?: boolean;
  /** The surface behind the gauge, so ticks read as cuts in the band. */
  tickColor?: string;
  children?: React.ReactNode;
}) {
  const { progress } = useTheme();
  const reduceMotion = useReduceMotion();
  const revealed = useIntroRevealed();
  const play = sweepIn && !reduceMotion;
  const shown = useSharedValue(play ? 0 : 1);
  useEffect(() => {
    if (!play || !revealed) return;
    shown.set(withDelay(60, withTiming(1, { duration: 620, easing: Easing.out(Easing.cubic) })));
  }, [play, revealed, shown]);
  const stroke = Math.round(size * 0.1);
  const r = (size - stroke) / 2;
  const c = size / 2;
  const capDeg = (stroke / 2 / r) * (180 / Math.PI);
  const sweep = 360 - (60 + 2 * capDeg);
  const start = -sweep / 2;
  const polar = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: c + r * Math.sin(rad), y: c - r * Math.cos(rad) };
  };
  const a = polar(start);
  const b = polar(sweep / 2);
  const d = `M ${a.x} ${a.y} A ${r} ${r} 0 1 1 ${b.x} ${b.y}`;
  const len = 2 * Math.PI * r * (sweep / 360);
  const p = fraction == null ? 0 : Math.max(0, Math.min(1, fraction));
  const fillProps = useAnimatedProps(() => ({ strokeDashoffset: len * p * (1 - shown.get()) }));
  const ticks = Array.from({ length: solid ? 0 : 11 }, (_, i) => {
    const deg = start - capDeg + ((sweep + 2 * capDeg) * (i + 1)) / 12;
    const rad = (deg * Math.PI) / 180;
    const inner = r - stroke * 0.22;
    const outer = r + stroke * 0.22;
    return {
      x1: c + inner * Math.sin(rad),
      y1: c - inner * Math.cos(rad),
      x2: c + outer * Math.sin(rad),
      y2: c - outer * Math.cos(rad),
    };
  });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Path
          d={d}
          stroke={progress.track}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
        />
        {p > 0.001 ? (
          <AnimatedPath
            d={d}
            stroke={progress.at(p)}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[len * p, len]}
            animatedProps={fillProps}
          />
        ) : null}
        {ticks.map((t, i) => (
          <Line key={i} {...t} stroke={tickColor} strokeWidth={1.4} strokeLinecap="round" />
        ))}
      </Svg>
      {children}
    </View>
  );
}

/** Seven quiet bars for targetless tiles: relative evidence, not a percentage. */
export function MiniBars({
  values,
  width = 92,
  height = 22,
  slots = 7,
}: {
  values: number[];
  width?: number;
  height?: number;
  /** Fixed slot count, so a new Counter's single period isn't one wide block. */
  slots?: number;
}) {
  const { color } = useTheme();
  const shown = values.slice(-slots);
  // Periods before the Counter existed stay as faint stubs on the left.
  const padded: (number | null)[] = [
    ...Array<null>(Math.max(0, slots - shown.length)).fill(null),
    ...shown,
  ];
  const max = Math.max(1, ...shown);
  const gap = 4;
  const w = (width - gap * (slots - 1)) / slots;
  const r = Math.min(2.5, w / 2);
  return (
    <Svg width={width} height={height}>
      {padded.map((v, i) => {
        const x = i * (w + gap);
        if (v == null || v <= 0) {
          return (
            <Path
              key={i}
              d={`M ${x} ${height} h ${w} v -2 h ${-w} Z`}
              fill={v == null ? color.gaugeEmpty : color.surface}
            />
          );
        }
        const h = Math.max(4, (v / max) * height);
        return (
          <Path
            key={i}
            d={`M ${x} ${height} v ${-(h - r)} q 0 ${-r} ${r} ${-r} h ${w - 2 * r} q ${r} 0 ${r} ${r} v ${h - r} Z`}
            fill={i === slots - 1 ? color.gaugeDark : color.gaugeLight}
          />
        );
      })}
    </Svg>
  );
}
