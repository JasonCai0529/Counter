import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { memoPreview, memoTitle, type Memo } from '../../domain/memos/memo';
import { haptics } from '../../platform/haptics/haptics';
import { useMemos } from '../../services/queries';
import {
  EmptyState,
  ErrorState,
  Group,
  IconButton,
  LoadingState,
  PrimaryButton,
  Screen,
} from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { plural } from '../../shared/formatting/numbers';
import { formatMemoWhen } from '../../shared/formatting/time';
import { useNow } from '../../shared/hooks/useNow';
import { color, space, type } from '../../shared/theme';

const write = () => {
  haptics.selection();
  router.push('/memos/edit');
};

/** Every memo, newest edit first: title, when, and the start of the rest (D-042). */
export function MemoListScreen() {
  const q = useMemos();
  const now = useNow();
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <IconButton icon="plus" onPress={write} accessibilityLabel="New memo" testID="memo-new" />
        ),
      }}
    />
  );

  if (q.isPending) return <LoadingState label="Loading memos" />;
  if (q.isError)
    return (
      <Screen>
        {header}
        <ErrorState body={userMessageOf(q.error)} onRetry={() => q.refetch()} />
      </Screen>
    );

  const memos = q.data;
  if (memos.length === 0) {
    return (
      <Screen>
        {header}
        <EmptyState
          title="Nothing written yet."
          body="A memo holds whatever you want to keep: an idea, a list, a thought for later."
          action={<PrimaryButton label="Write a memo" onPress={write} testID="memo-first" />}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <Text style={styles.count}>{plural(memos.length, 'memo')}</Text>
      <Group>
        {memos.map((m) => (
          <MemoRow key={m.id} memo={m} now={now} />
        ))}
      </Group>
    </Screen>
  );
}

function MemoRow({ memo, now }: { memo: Memo; now: number }) {
  const title = memoTitle(memo.body);
  const preview = memoPreview(memo.body);
  const when = formatMemoWhen(memo.updatedAt, now);
  return (
    <Pressable
      testID={`memo-row-${memo.id}`}
      onPress={() => router.push({ pathname: '/memos/edit', params: { memoId: memo.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${when}${preview ? `, ${preview}` : ''}`}
      accessibilityHint="Opens this memo"
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.pressed }]}
    >
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.meta}>
        <Text style={styles.when}>{when}</Text>
        <Text style={styles.preview} numberOfLines={1}>
          {preview || 'No more text'}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  count: { ...type.caption, marginBottom: -space.xs, paddingHorizontal: space.xxs },
  row: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: 3 },
  title: { ...type.counterTitle },
  meta: { flexDirection: 'row', gap: space.xs },
  when: { ...type.caption, color: color.textPrimary, fontVariant: ['tabular-nums'] },
  preview: { ...type.caption, fontWeight: '500', flex: 1 },
});
