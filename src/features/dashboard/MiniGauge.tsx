import { View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { PROGRESS_TRACK, rampAt } from '../../shared/theme';

/**
 * The Counter's instrument in miniature: the same 300° arc and 60° opening,
 * static (no animation at rest). Targetless gauges draw no fill — never a
 * fabricated percentage.
 */
export function MiniGauge({
  size = 92,
  fraction,
  solid,
  children,
}: {
  size?: number;
  fraction: number | null;
  /** No section ticks: the in-one-go band is empty or full. */
  solid?: boolean;
  children?: React.ReactNode;
}) {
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
          stroke={PROGRESS_TRACK}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
        />
        {p > 0.001 ? (
          <Path
            d={d}
            stroke={rampAt(p)}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[len * p, len]}
          />
        ) : null}
        {ticks.map((t, i) => (
          <Line key={i} {...t} stroke="#F3F7F2" strokeWidth={1.4} strokeLinecap="round" />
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
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  const max = Math.max(1, ...values);
  const gap = 3;
  const w = (width - gap * (values.length - 1)) / values.length;
  return (
    <Svg width={width} height={height}>
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(3, (v / max) * height) : 2;
        return (
          <Path
            key={i}
            d={`M ${i * (w + gap)} ${height} h ${w} v ${-h} h ${-w} Z`}
            fill={v > 0 ? (i === values.length - 1 ? '#3E6352' : '#9DB2A7') : '#DBDEDF'}
          />
        );
      })}
    </Svg>
  );
}
