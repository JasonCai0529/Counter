import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { ReminderScreen } from '@/features/reminders/ReminderScreen';

export default function Route() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return <WithCounter id={counterId}>{(detail) => <ReminderScreen detail={detail} />}</WithCounter>;
}
