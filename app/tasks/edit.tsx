import { useLocalSearchParams } from 'expo-router';

import { isCalendarDate } from '@/domain/period/calendarDate';
import { TaskEditorScreen } from '@/features/tasks/TaskEditorScreen';
import { useTaskDay } from '@/services/queries';
import { ErrorState, LoadingState, Screen } from '@/shared/components';

/**
 * `date`: the day the task is on (default today). A new task goes on that
 * day; an existing one is looked up on that day's list (D-051).
 */
export default function TaskEditRoute() {
  const params = useLocalSearchParams<{ taskId?: string; date?: string }>();
  const date = isCalendarDate(params.date) ? params.date : undefined;
  const day = useTaskDay(date);
  if (!params.taskId) return <TaskEditorScreen existing={null} date={date} />;
  if (day.isPending) return <LoadingState />;
  const existing = day.data?.tasks.find((t) => t.task.id === params.taskId && !t.preview) ?? null;
  if (!existing) {
    return (
      <Screen>
        <ErrorState title="This task is no longer on that list." />
      </Screen>
    );
  }
  return <TaskEditorScreen key={existing.task.id} existing={existing} />;
}
