import type { RecentActivityItem } from '../../data/queries/readModels';
import type { CalendarDate } from '../../domain/period/calendarDate';
import { entryText } from '../../shared/formatting/measure';
import { activityWhen } from '../activity/ActivityRows';
import { DockCard, DockIcon } from './DockCard';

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
  const line = `${latest.title}, ${entryText(latest, latest.value)}, ${activityWhen(latest, today)}`;
  return (
    <DockCard
      testID="activity-card"
      leading={<DockIcon name="history" />}
      title="Recent activity"
      line={line}
      onPress={onPress}
      accessibilityLabel={`Recent activity. Latest: ${line}`}
      accessibilityHint="Opens all entries"
    />
  );
}
