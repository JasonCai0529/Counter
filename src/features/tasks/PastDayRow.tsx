import type { CalendarDate } from '../../domain/period/calendarDate';
import { calendarLeaf } from '../../domain/period/format';
import type { DayPlanSummary } from '../../domain/tasks/types';
import { CalendarLeaf } from '../../shared/components';
import { CalendarDayRow } from './CalendarDayRow';
import { daySummaryLine } from './TaskVisuals';

/**
 * An earlier day as a page torn from a calendar: the month on the band, the
 * day number below, and the page filled from the bottom by how much of that
 * day's plan got done. A finished day closes with a check on the corner.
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
    <CalendarDayRow
      leaf={
        <CalendarLeaf
          band={leaf.month}
          body={leaf.day}
          fraction={summary.fraction}
          done={summary.allDone}
        />
      }
      title={leaf.title}
      status={status}
      detail={detail}
      icon="chevronRight"
      onPress={onPress}
      accessibilityLabel={`${leaf.spoken}, ${status}`}
      accessibilityHint={detail || undefined}
      testID={testID}
    />
  );
}
