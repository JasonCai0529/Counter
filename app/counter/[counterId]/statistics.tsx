import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { StatisticsScreen } from '@/features/statistics/StatisticsScreen';

export default function StatisticsRoute() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return (
    <WithCounter id={counterId}>{(detail) => <StatisticsScreen detail={detail} />}</WithCounter>
  );
}
