import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { CounterSettingsScreen } from '@/features/counter-settings/CounterSettingsScreen';

export default function CounterSettingsRoute() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return (
    <WithCounter id={counterId}>
      {(detail) => (
        <CounterSettingsScreen
          key={`${detail.counter.id}:${detail.counter.updatedAt}`}
          detail={detail}
        />
      )}
    </WithCounter>
  );
}
