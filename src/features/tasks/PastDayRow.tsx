import { Pressable, StyleSheet, View } from 'react-native';

import type { CalendarDate } from '../../domain/period/calendarDate';
import { calendarLeaf } from '../../domain/period/format';
import type { DayPlanSummary } from '../../domain/tasks/types';
import { Icon } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { color, FONT, rampAt, space, type } from '../../shared/theme';
import { daySummaryLine } from './TaskVisuals';

const LEAF_W = 46;
const BAND_H = 15;
const BODY_H = 37;

/**
 * An earlier day as a page torn from a calendar: the month on the band, the
 * day number below, and the page filled from the bottom by how much of that
 * day's plan got done. A finished day closes with a check on the corner.
 * Every page is the same width, so the dates line up down the list.
 */
export function PastDayRow({
  date,
  today,
  summary,
  titles,
  onPress,
  testID,
}: {
  date: CalendarDate;
  today: CalendarDate;
  summary: DayPlanSummary;
  titles: readonly string[];
  onPress: () => void;
  testID?: string;
}) {
  const leaf = calendarLeaf(date, today);
  const p = Math.max(0, Math.min(1, summary.fraction));
  const tone = rampAt(p);
  const status = daySummaryLine(summary);
  const detail = titles.join(', ');
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${leaf.spoken}, ${status}`}
      accessibilityHint={detail || undefined}
      style={({ pressed }) => pressed && { backgroundColor: color.pressed }}
    >
      <View style={styles.row}>
        <View style={styles.leafWrap}>
          {/* The page beneath: this one has been torn off the pad. */}
          <View style={styles.under} />
          <View style={styles.leaf}>
            <View style={[styles.band, { backgroundColor: p > 0 ? tone : color.surface }]}>
              <Text
                style={[styles.month, { color: p > 0 ? color.white : color.textSecondary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {leaf.month}
              </Text>
            </View>
            <View style={styles.body}>
              {p > 0 ? (
                <View
                  style={[
                    styles.fill,
                    {
                      height: BODY_H * p,
                      backgroundColor: tone,
                      opacity: summary.allDone ? 0.2 : 0.14,
                    },
                  ]}
                />
              ) : null}
              <Text style={[styles.day, p === 0 && { color: color.textSecondary }]}>
                {leaf.day}
              </Text>
            </View>
          </View>
          {summary.allDone ? (
            <View style={[styles.stamp, { backgroundColor: tone }]}>
              <Icon name="check" size={11} tint={color.white} />
            </View>
          ) : null}
        </View>
        <View style={styles.text}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={1}>
              {leaf.title}
            </Text>
            <Text style={styles.status} numberOfLines={1}>
              {status}
            </Text>
          </View>
          {detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {detail}
            </Text>
          ) : null}
        </View>
        <Icon name="chevronRight" size={18} tint={color.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
  },
  leafWrap: { width: LEAF_W + 3, height: BAND_H + BODY_H + 3 },
  under: {
    position: 'absolute',
    left: 3,
    top: 3,
    width: LEAF_W,
    height: BAND_H + BODY_H,
    borderRadius: 9,
    backgroundColor: color.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.surface,
  },
  leaf: {
    width: LEAF_W,
    height: BAND_H + BODY_H,
    borderRadius: 9,
    overflow: 'hidden',
    backgroundColor: color.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.surface,
  },
  band: { height: BAND_H, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  month: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  day: {
    fontFamily: FONT.display,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: color.textPrimary,
  },
  stamp: {
    position: 'absolute',
    right: -8,
    top: -8,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: color.card,
  },
  text: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  title: { flex: 1, fontSize: 17, fontWeight: '600', color: color.textPrimary },
  status: { ...type.secondary, fontVariant: ['tabular-nums'] },
  detail: { ...type.secondary, fontSize: 14, lineHeight: 19 },
});
