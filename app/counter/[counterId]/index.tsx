import { useLocalSearchParams } from 'expo-router';

import { CounterScreen } from '@/features/counter/CounterScreen';
import { WithCounter } from '@/features/counter/CounterRoute';

export default function CounterRoute() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return (
    <WithCounter id={counterId} chromeless>
      {(detail) => <CounterScreen key={detail.counter.id} detail={detail} />}
    </WithCounter>
  );
}
