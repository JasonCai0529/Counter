import { useLocalSearchParams } from 'expo-router';

import { isCalendarDate } from '@/domain/period/calendarDate';
import { TaskDayScreen } from '@/features/tasks/TaskDayScreen';
import { ErrorState, Screen } from '@/shared/components';

export default function TaskDayRoute() {
  const { date } = useLocalSearchParams<{ date: string }>();
  if (!isCalendarDate(date)) {
    return (
      <Screen>
        <ErrorState title="This day can’t be shown." />
      </Screen>
    );
  }
  return <TaskDayScreen date={date} />;
}
