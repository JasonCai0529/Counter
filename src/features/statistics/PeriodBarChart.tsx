import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';

import { type ChartBar, groupStarts } from '../../domain/statistics/statistics';
import { haptics } from '../../platform/haptics/haptics';
import { formatValue } from '../../shared/formatting/numbers';
import { createStyles, space, useTheme } from '../../shared/theme';

const PLOT_H = 128;
const TOP_PAD = 18;
/** One line of axis text. */
const ROW_H = 13;
const GROUP_H = 15;
const GAP = 4;
const RADIUS = 4;
const MIN_SLOTS = 12;
const MAX_BAR_W = 28;
/** The pressed bar is lightened toward white, so it reads as picked. */
const WHITEN = 0.55;

/** A bar with a rounded data-end and a square baseline (dataviz mark spec). */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  return `M ${x} ${y + h} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h} Z`;
}

/**
 * Comparable historical periods as bars (docs/03). Height carries the value;
 * the progress ramp is a redundant cue only. A dashed line marks the target.
 * Under the bars: the day (with its weekday letter for days), and a month or
 * year row that names each new group. Press or slide across the bars to
 * read one; only that bar whitens.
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
  const styles = useStyles();
  const { color, progress: ramps } = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const selectedRef = useRef<number | null>(null);
  const max = Math.max(1, target ?? 0, ...bars.map((b) => b.total)) * 1.08;
  const plotH = PLOT_H;
  const baseline = TOP_PAD + plotH;
  const hasTicks = bars.some((b) => b.tick !== '');
  const tickY = baseline + ROW_H;
  const labelY = baseline + (hasTicks ? ROW_H * 2 : ROW_H);
  const groupY = labelY + GROUP_H;
  const height = groupY + 5;
  // Fixed slots: a young Counter shows a few bars at the right, not one
  // full-width slab. The current period is always the rightmost slot.
  const n = Math.max(MIN_SLOTS, bars.length);
  const slotW = (width - GAP * (n - 1)) / n;
  const barW = Math.max(4, Math.min(MAX_BAR_W, slotW));
  const offset = n - bars.length;
  const slotX = (i: number) => (offset + i) * (slotW + GAP);
  const xOf = (i: number) => slotX(i) + (slotW - barW) / 2;
  const yOf = (v: number) => TOP_PAD + plotH - (v / max) * plotH;
  const bestIndex = bars.reduce(
    (best, b, i) => (b.total > (bars[best]?.total ?? -1) ? i : best),
    0,
  );
  const starts = groupStarts(bars);
  const sel = selected != null ? bars[selected] : null;

  const summary = bars.map((b) => `${b.a11yLabel}: ${format(b.total)}`).join(', ');

  /** The bar under a finger at x, or null over the empty leading slots. */
  const pick = (x: number) => {
    const i = Math.floor((x + GAP / 2) / (slotW + GAP)) - offset;
    const next = i >= 0 && i < bars.length ? i : null;
    if (next === selectedRef.current) return;
    selectedRef.current = next;
    setSelected(next);
    if (next != null) haptics.selection();
  };
  const clear = () => {
    selectedRef.current = null;
    setSelected(null);
  };

  return (
    <View
      accessible
      accessibilityLabel={`${caption}. ${summary}${target != null ? `. Target ${format(target)}` : ''}`}
    >
      <View style={styles.readout}>
        <Text style={[styles.readoutText, sel && styles.readoutPicked]} numberOfLines={1}>
          {sel ? `${sel.readout}: ${format(sel.total)}${unit ? ` ${unit}` : ''}` : caption}
        </Text>
      </View>
      <View>
        <Svg width={width} height={height}>
          <Line
            x1={0}
            x2={width}
            y1={baseline}
            y2={baseline}
            stroke={color.surface}
            strokeWidth={1}
          />
          {bars.map((b, i) => {
            const x = xOf(i);
            const h = b.total > 0 ? Math.max(3, baseline - yOf(b.total)) : 0;
            const fill =
              target != null ? ramps.at(Math.min(1, b.total / target)) : ramps.targetless;
            const d =
              h > 0
                ? barPath(x, baseline - h, barW, h)
                : `M ${x} ${baseline - 1} h ${barW} v 1 h ${-barW} Z`;
            return (
              <G key={b.key}>
                <Path d={d} fill={h > 0 ? fill : color.surface} opacity={b.isCurrent ? 1 : 0.88} />
                {selected === i ? <Path d={d} fill="#FFFFFF" opacity={WHITEN} /> : null}
              </G>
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
          {bars.map((b, i) => {
            const strong = b.isCurrent || selected === i;
            const x = xOf(i) + barW / 2;
            const tone = strong ? color.textPrimary : color.textSecondary;
            return (
              <G key={`l-${b.key}`}>
                {b.tick ? (
                  <SvgText
                    x={x}
                    y={tickY}
                    fontSize={9.5}
                    fontWeight="600"
                    fill={tone}
                    opacity={strong ? 1 : 0.7}
                    textAnchor="middle"
                  >
                    {b.tick}
                  </SvgText>
                ) : null}
                <SvgText
                  x={x}
                  y={labelY}
                  fontSize={10.5}
                  fontWeight={strong ? '800' : '600'}
                  fill={tone}
                  textAnchor="middle"
                >
                  {b.label}
                </SvgText>
              </G>
            );
          })}
          {starts.map((i) => (
            <G key={`g-${bars[i]!.key}`}>
              {i > 0 ? (
                // A hairline between groups, from the baseline through the labels.
                <Line
                  x1={slotX(i) - GAP / 2}
                  x2={slotX(i) - GAP / 2}
                  y1={baseline}
                  y2={groupY}
                  stroke={color.textSecondary}
                  strokeOpacity={0.35}
                  strokeWidth={1}
                />
              ) : null}
              <SvgText
                x={slotX(i) + (i > 0 ? 1 : 0)}
                y={groupY}
                fontSize={10.5}
                fontWeight="700"
                fill={color.textPrimary}
                textAnchor="start"
              >
                {bars[i]!.group}
              </SvgText>
            </G>
          ))}
        </Svg>
        {/* One surface for the whole plot: press a bar, or slide across them. */}
        <View
          style={StyleSheet.absoluteFill}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          testID="chart-touch"
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
          onResponderMove={(e) => pick(e.nativeEvent.locationX)}
          onResponderRelease={clear}
          onResponderTerminate={clear}
          onResponderTerminationRequest={() => true}
        />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  readout: { minHeight: 22, marginBottom: space.xs },
  readoutText: { ...type.caption, fontWeight: '600' },
  readoutPicked: { color: color.textPrimary, fontWeight: '700' },
}));
