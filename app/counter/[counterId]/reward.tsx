import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { RewardScreen } from '@/features/rewards/RewardScreen';

export default function Route() {
  const { counterId } = useLocalSearchParams<{ counterId: string }>();
  return <WithCounter id={counterId}>{(detail) => <RewardScreen detail={detail} />}</WithCounter>;
}
