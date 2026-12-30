import { router, Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import type { CounterReadModel } from '../../data/queries/readModels';
import { useCounterDetail } from '../../services/queries';
import { EmptyState, ErrorState, LoadingState, PrimaryButton, Screen } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { useTheme } from '../../shared/theme';

/**
 * Loads a Counter for any counter/[counterId] route and fails safely when the
 * ID is missing or deleted (docs/07 router tests).
 */
export function WithCounter({ id, children, chromeless }: { id: string | undefined; children: (detail: CounterReadModel) => ReactNode; chromeless?: boolean }) {
  const { color } = useTheme();
  const q = useCounterDetail(id);
  if (q.isPending) {
    return (
      <View style={{ flex: 1, backgroundColor: color.background }}>
        <LoadingState label="Loading Counter" />
      </View>
    );
  }
  if (q.isError) {
    return (
      <Screen edges={chromeless ? ['top', 'bottom'] : ['bottom']}>
        <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
      </Screen>
    );
  }
  if (!q.data) {
    return (
      <Screen edges={chromeless ? ['top', 'bottom'] : ['bottom']}>
        <Stack.Screen options={{ headerShown: true, title: '' }} />
        <EmptyState
          title="This Counter no longer exists."
          body="It may have been deleted, or replaced by a restored backup."
          action={<PrimaryButton label="Go to Dashboard" onPress={() => router.dismissTo('/')} />}
        />
      </Screen>
    );
  }
  return <>{children(q.data)}</>;
}
