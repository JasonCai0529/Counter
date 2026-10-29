import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { PeriodDetailScreen } from '@/features/history/PeriodDetailScreen';

export default function PeriodRoute() {
  const { counterId, periodKey } = useLocalSearchParams<{ counterId: string; periodKey: string }>();
  return (
    <WithCounter id={counterId}>
      {(detail) => <PeriodDetailScreen detail={detail} periodKey={periodKey ?? ''} />}
    </WithCounter>
  );
}
