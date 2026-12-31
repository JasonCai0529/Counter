import { useLocalSearchParams } from 'expo-router';

import { WithCounter } from '@/features/counter/CounterRoute';
import { RewardTrimScreen } from '@/features/rewards/RewardTrimScreen';

export default function Route() {
  const { counterId, staged } = useLocalSearchParams<{ counterId: string; staged?: string }>();
  return (
    <WithCounter id={counterId}>
      {(detail) => <RewardTrimScreen detail={detail} stagedId={staged} />}
    </WithCounter>
  );
}
