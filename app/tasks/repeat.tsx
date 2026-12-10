import { useLocalSearchParams } from 'expo-router';

import { RepeatTasksScreen } from '@/features/tasks/RepeatTasksScreen';
import { ErrorState, Screen } from '@/shared/components';

export default function TaskRepeatRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) {
    return (
      <Screen>
        <ErrorState title="There’s no earlier list to repeat." />
      </Screen>
    );
  }
  return <RepeatTasksScreen key={from} from={from} />;
}
