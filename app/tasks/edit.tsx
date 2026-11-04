import { useLocalSearchParams } from 'expo-router';

import { TaskEditorScreen } from '@/features/tasks/TaskEditorScreen';
import { useTaskDay } from '@/services/queries';
import { ErrorState, LoadingState, Screen } from '@/shared/components';

export default function TaskEditRoute() {
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const day = useTaskDay();
  if (!taskId) return <TaskEditorScreen existing={null} />;
  if (day.isPending) return <LoadingState />;
  const existing = day.data?.tasks.find((t) => t.task.id === taskId) ?? null;
  if (!existing) {
    return (
      <Screen>
        <ErrorState title="This task is no longer on today’s list." />
      </Screen>
    );
  }
  return <TaskEditorScreen key={existing.task.id} existing={existing} />;
}
