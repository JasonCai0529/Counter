import { Pressable, StyleSheet, View } from 'react-native';

import type { CalendarDate } from '../../domain/period/calendarDate';
import { calendarLeaf } from '../../domain/period/format';
import type { DayPlanSummary } from '../../domain/tasks/types';
import { CalendarLeaf, Icon } from '../../shared/components';
import { Text } from '../../shared/components/Text';
import { color, space, type } from '../../shared/theme';
import { daySummaryLine } from './TaskVisuals';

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
        <CalendarLeaf
          band={leaf.month}
          body={leaf.day}
          fraction={summary.fraction}
          done={summary.allDone}
        />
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
  text: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs },
  title: { flex: 1, fontSize: 17, fontWeight: '600', color: color.textPrimary },
  status: { ...type.secondary, fontVariant: ['tabular-nums'] },
  detail: { ...type.secondary, fontSize: 14, lineHeight: 19 },
});
