import { View } from 'react-native';
import { Text } from '../../shared/components/Text';

import type { RecentActivityItem } from '../../data/queries/readModels';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { Icon, ScalePressable } from '../../shared/components';
import { entryText } from '../../shared/formatting/measure';
import { createStyles, radius, space, useTheme } from '../../shared/theme';
import { activityWhen } from '../activity/ActivityRows';

/**
 * Recent activity on the Dashboard, folded into one row with the latest
 * entry; the entries themselves open on their own screen (D-059).
 */
export function ActivityCard({
  latest,
  today,
  onPress,
}: {
  latest: RecentActivityItem;
  today: CalendarDate;
  onPress: () => void;
}) {
  const styles = useStyles();
  const { color } = useTheme();
  const line = `${latest.title}, ${entryText(latest, latest.value)}, ${activityWhen(latest, today)}`;
  return (
    <ScalePressable
      testID="activity-card"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Recent activity. Latest: ${line}`}
      accessibilityHint="Opens all entries"
      style={styles.card}
    >
      <View style={styles.icon}>
        <Icon name="history" size={18} tint={color.accent} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title}>Recent activity</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {line}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} tint={color.textMuted} />
    </ScalePressable>
  );
}

const useStyles = createStyles(({ color, type }) => ({
  // The same footprint as "Plan your day" above it.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderRadius: radius.card,
    backgroundColor: color.white,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: color.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { ...type.counterTitle },
  meta: { ...type.caption },
}));
