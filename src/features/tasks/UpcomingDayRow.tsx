import type { UpcomingDay } from '../../data/queries/readModels';
import { addDays, type CalendarDate } from '../../domain/period/calendarDate';
import { calendarLeaf } from '../../domain/period/format';
import { CalendarLeaf } from '../../shared/components';
import { plural } from '../../shared/formatting/numbers';
import { CalendarDayRow } from './CalendarDayRow';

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
    <CalendarDayRow
      leaf={<CalendarLeaf band={leaf.month} body={leaf.day} ahead />}
      title={title}
      status={status}
      detail={detail && detail[0]!.toUpperCase() + detail.slice(1)}
      icon={planned > 0 ? 'chevronRight' : 'plus'}
      onPress={onPress}
      accessibilityLabel={spoken}
      accessibilityHint={planned > 0 ? 'Opens that day’s list' : 'Plan that day'}
      testID={`task-upcoming-${day.date}`}
    />
  );
}
