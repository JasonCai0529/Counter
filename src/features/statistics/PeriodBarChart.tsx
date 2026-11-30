import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import type { ChartBar } from '../../domain/statistics/statistics';
import { formatValue } from '../../shared/formatting/numbers';
import { color, rampAt, space, TARGETLESS_FILL, type } from '../../shared/theme';

const HEIGHT = 168;
const LABEL_H = 22;
const TOP_PAD = 18;
const GAP = 4;
const RADIUS = 4;
const MIN_SLOTS = 12;
const MAX_BAR_W = 28;

/** A bar with a rounded data-end and a square baseline (dataviz mark spec). */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  return `M ${x} ${y + h} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h} Z`;
}

/**
 * Comparable historical periods as bars (docs/03). Height carries the value;
 * the progress ramp is a redundant cue only. A dashed line marks the target.
 * Press a bar to read its exact value.
 */
export function PeriodBarChart({
  bars,
  target,
  width,
  unit,
  format = formatValue,
  caption,
}: {
  bars: ChartBar[];
  target: number | null;
  width: number;
  unit: string;
  /** How totals are written (durations for a timer). */
  format?: (n: number) => string;
  caption: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, target ?? 0, ...bars.map((b) => b.total)) * 1.08;
  const plotH = HEIGHT - LABEL_H - TOP_PAD;
  // Fixed slots: a young Counter shows a few bars at the right, not one
  // full-width slab. The current period is always the rightmost slot.
  const n = Math.max(MIN_SLOTS, bars.length);
  const slotW = (width - GAP * (n - 1)) / n;
  const barW = Math.max(4, Math.min(MAX_BAR_W, slotW));
  const offset = n - bars.length;
  const xOf = (i: number) => (offset + i) * (slotW + GAP) + (slotW - barW) / 2;
  const yOf = (v: number) => TOP_PAD + plotH - (v / max) * plotH;
  const bestIndex = bars.reduce(
    (best, b, i) => (b.total > (bars[best]?.total ?? -1) ? i : best),
    0,
  );
  const labelEvery = n > 12 ? 2 : 1;
  const sel = selected != null ? bars[selected] : null;

  const summary = bars.map((b) => `${b.a11yLabel}: ${format(b.total)}`).join(', ');

  return (
    <View
      accessible
      accessibilityLabel={`${caption}. ${summary}${target != null ? `. Target ${format(target)}` : ''}`}
    >
      <View style={styles.readout}>
        <Text style={styles.readoutText}>
          {sel
            ? `${sel.label}${sel.isCurrent ? ' (current)' : ''}: ${format(sel.total)}${unit ? ` ${unit}` : ''}`
            : caption}
        </Text>
      </View>
      <View>
        <Svg width={width} height={HEIGHT}>
          <Line
            x1={0}
            x2={width}
            y1={TOP_PAD + plotH}
            y2={TOP_PAD + plotH}
            stroke={color.surface}
            strokeWidth={1}
          />
          {bars.map((b, i) => {
            const x = xOf(i);
            const h = b.total > 0 ? Math.max(3, TOP_PAD + plotH - yOf(b.total)) : 0;
            const fill = target != null ? rampAt(Math.min(1, b.total / target)) : TARGETLESS_FILL;
            const dimmed = selected != null && selected !== i;
            return (
              <Path
                key={b.key}
                d={
                  h > 0
                    ? barPath(x, TOP_PAD + plotH - h, barW, h)
                    : `M ${x} ${TOP_PAD + plotH - 1} h ${barW} v 1 h ${-barW} Z`
                }
                fill={h > 0 ? fill : color.surface}
                opacity={dimmed ? 0.45 : b.isCurrent ? 1 : 0.88}
              />
            );
          })}
          {bars.map((b, i) => {
            const show = b.total > 0 && (b.isCurrent || i === bestIndex);
            if (!show) return null;
            const x = xOf(i) + barW / 2;
            return (
              <SvgText
                key={`v-${b.key}`}
                x={x}
                y={Math.max(11, yOf(b.total) - 5)}
                fontSize={11}
                fontWeight="700"
                fill={color.textPrimary}
                textAnchor="middle"
              >
                {format(b.total)}
              </SvgText>
            );
          })}
          {target != null ? (
            <>
              <Line
                x1={0}
                x2={width}
                y1={yOf(target)}
                y2={yOf(target)}
                stroke={color.textPrimary}
                strokeOpacity={0.55}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              {/* On the left: the current period's value label sits at the right. */}
              <SvgText
                x={0}
                y={yOf(target) - 5}
                fontSize={11}
                fontWeight="600"
                fill={color.textSecondary}
                textAnchor="start"
              >
                {`Target ${format(target)}`}
              </SvgText>
            </>
          ) : null}
          {bars.map((b, i) =>
            i % labelEvery === 0 || b.isCurrent ? (
              <SvgText
                key={`l-${b.key}`}
                x={xOf(i) + barW / 2}
                y={HEIGHT - 6}
                fontSize={10.5}
                fontWeight={b.isCurrent ? '800' : '600'}
                fill={b.isCurrent ? color.textPrimary : color.textSecondary}
                textAnchor="middle"
              >
                {b.label}
              </SvgText>
            ) : null,
          )}
        </Svg>
        <View
          style={StyleSheet.absoluteFill}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <View style={styles.hitRow}>
            {bars.map((b, i) => (
              <Pressable
                key={b.key}
                style={{ width: barW + (i < n - 1 ? GAP : 0), height: HEIGHT }}
                onPressIn={() => setSelected(i)}
                onPressOut={() => setSelected(null)}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { minHeight: 22, marginBottom: space.xs },
  readoutText: { ...type.caption, fontWeight: '600' },
  hitRow: { flexDirection: 'row' },
});
