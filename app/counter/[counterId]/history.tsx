import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { HistoryScreen } from '@/features/history/HistoryScreen';

export default function HistoryRoute() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return <WithCounter id={counterId}>{(detail) => <HistoryScreen detail={detail} />}</WithCounter>;
}
