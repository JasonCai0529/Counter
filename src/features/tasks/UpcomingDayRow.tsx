import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { UpcomingDay } from '../../data/queries/readModels';
import { addDays, type CalendarDate } from '../../domain/period/calendarDate';
import { calendarLeaf } from '../../domain/period/format';
import { CalendarLeaf, Icon } from '../../shared/components';
import { plural } from '../../shared/formatting/numbers';
import { color, space, type } from '../../shared/theme';

/**
 * A day ahead as a blank calendar page (D-051): what is planned on it so
 * far, and how many repeating tasks it will get. Tomorrow is always offered,
 * planned or not, so planning ahead is one tap away.
 */
export function UpcomingDayRow({
  day,
  today,
  onPress,
}: {
  day: UpcomingDay;
  today: CalendarDate;
  onPress: () => void;
}) {
  const leaf = calendarLeaf(day.date, today);
  const title = day.date === addDays(today, 1) ? 'Tomorrow' : leaf.title;
  const planned = day.titles.length;
  const status =
    planned > 0 ? `${planned} planned` : day.repeating > 0 ? '' : 'Nothing planned yet';
  const repeating = day.repeating > 0 ? plural(day.repeating, 'repeating task') : '';
  const detail = [day.titles.join(', '), repeating ? `plus ${repeating}` : '']
    .filter(Boolean)
    .join(', ');
  const spoken = [title === leaf.title ? leaf.spoken : `${title}, ${leaf.spoken}`, status, detail]
    .filter(Boolean)
    .join('. ');
  return (
    <Pressable
      testID={`task-upcoming-${day.date}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={planned > 0 ? 'Opens that day’s list' : 'Plan that day'}
      style={({ pressed }) => pressed && { backgroundColor: color.pressed }}
    >
      <View style={styles.row}>
        <CalendarLeaf band={leaf.month} body={leaf.day} ahead />
        <View style={styles.text}>
          <View style={styles.titleLine}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {status ? (
              <Text style={styles.status} numberOfLines={1}>
                {status}
              </Text>
            ) : null}
          </View>
          {detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {detail[0]!.toUpperCase() + detail.slice(1)}
            </Text>
          ) : null}
        </View>
        <Icon name={planned > 0 ? 'chevronRight' : 'plus'} size={18} tint={color.textMuted} />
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
