import { useLocalSearchParams } from 'expo-router';

import { MemoEditorScreen } from '@/features/memos/MemoEditorScreen';
import { useMemos } from '@/services/queries';
import { ErrorState, LoadingState, Screen } from '@/shared/components';

export default function MemoEditRoute() {
  const { memoId } = useLocalSearchParams<{ memoId?: string }>();
  const memos = useMemos();
  if (!memoId) return <MemoEditorScreen existing={null} />;
  if (memos.isPending) return <LoadingState />;
  const existing = memos.data?.find((m) => m.id === memoId) ?? null;
  if (!existing) {
    return (
      <Screen>
        <ErrorState title="This memo is no longer here." />
      </Screen>
    );
  }
  return <MemoEditorScreen key={existing.id} existing={existing} />;
}
