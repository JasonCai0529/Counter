import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { RecentActivityItem } from '../../data/queries/readModels';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { dayHeading } from '../../domain/period/format';
import { TextButton } from '../../shared/components';
import { entryParts, entryText } from '../../shared/formatting/measure';
import { formatClock } from '../../shared/formatting/time';
import { createStyles, space, useTheme } from '../../shared/theme';

/** The activity list, flat for a virtualized list: a day, then its entries. */
export type ActivityRow =
  | { kind: 'day'; key: string; date: CalendarDate }
  | { kind: 'entry'; key: string; item: RecentActivityItem };

/** Entries (newest first) with a row naming each day before its first entry. */
export function activityRows(items: readonly RecentActivityItem[]): ActivityRow[] {
  const rows: ActivityRow[] = [];
  let day: CalendarDate | null = null;
  for (const item of items) {
    if (item.localDate !== day) {
      day = item.localDate;
      // Named by its first entry: travel can put one date in the list twice.
      rows.push({ kind: 'day', key: `day-${item.entryId}`, date: day });
    }
    rows.push({ kind: 'entry', key: item.entryId, item });
  }
  return rows;
}

/** "9:41 AM" today, "Yesterday, 9:41 AM" or "Tue, Dec 29, 9:41 AM" before. */
export function activityWhen(
  a: Pick<RecentActivityItem, 'loggedAt' | 'localDate'>,
  today: CalendarDate,
): string {
  const time = formatClock(a.loggedAt);
  return a.localDate === today ? time : `${dayHeading(a.localDate, today)}, ${time}`;
}

export function ActivityDay({ date, today }: { date: CalendarDate; today: CalendarDate }) {
  const styles = useStyles();
  return (
    <Text style={styles.day} accessibilityRole="header">
      {dayHeading(date, today)}
    </Text>
  );
}

/** One entry: when, a dot in its Counter's progress colour, the Counter and the amount. */
export function ActivityEntry({
  item: a,
  today,
  dot,
  onPress,
}: {
  item: RecentActivityItem;
  today: CalendarDate;
  dot: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { amount, unit } = entryParts(a, a.value);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${a.title}, ${entryText(a, a.value)}, ${activityWhen(a, today)}`}
      style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
    >
      <Text style={styles.time} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {formatClock(a.loggedAt)}
      </Text>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <Text style={styles.title} numberOfLines={1}>
        {a.title}
      </Text>
      {/* "+33" in full weight, then the unit set apart in a lighter one. */}
      <View style={styles.amount}>
        <Text style={styles.value} numberOfLines={1}>
          {amount}
        </Text>
        {unit ? (
          <Text style={styles.unit} numberOfLines={1}>
            {unit}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Below the loaded entries: more on the way, or a way to try again. */
export function ActivityFooter({
  loading,
  failed,
  onRetry,
}: {
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  if (loading) return <ActivityIndicator style={styles.more} color={color.textSecondary} />;
  if (!failed) return null;
  return (
    <View style={styles.failed}>
      <Text style={styles.failedText}>Couldn’t load more activity.</Text>
      <TextButton label="Try again" onPress={onRetry} testID="activity-retry" />
    </View>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  day: {
    ...type.caption,
    color: color.textPrimary,
    fontSize: 15,
    paddingTop: space.lg,
    paddingBottom: space.xxs,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: space.sm,
    borderRadius: 10,
  },
  pressed: { backgroundColor: color.pressed },
  // A fixed column: "9:41 PM" and "10:05 PM" differ in width, which would
  // shift the rest of the row from line to line.
  time: { ...type.caption, fontWeight: '500', fontVariant: ['tabular-nums'], width: 72 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { ...type.bodyStrong, fontSize: 15, flex: 1 },
  amount: { flexDirection: 'row', alignItems: 'baseline', gap: 5, flexShrink: 0 },
  value: {
    fontSize: 15,
    fontWeight: '700',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  unit: { flexShrink: 1, fontSize: 14, fontWeight: '500', color: color.textSecondary },
  more: { paddingVertical: space.lg },
  failed: { alignItems: 'center', paddingVertical: space.sm },
  failedText: { ...type.secondary, fontSize: 15 },
}));
