import { useLocalSearchParams } from 'expo-router';

import { CreateCounterScreen } from '@/features/create-counter/CreateCounterScreen';
import { ideaByKey } from '@/features/create-counter/ideas';

export default function NewCounterRoute() {
  const { idea } = useLocalSearchParams<{ idea?: string }>();
  return <CreateCounterScreen idea={ideaByKey(idea)} />;
}
