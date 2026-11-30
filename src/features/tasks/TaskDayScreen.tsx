import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { dayHeading } from '../../domain/period/format';
import { useTaskDay } from '../../services/queries';
import { ErrorState, Group, LoadingState, Screen } from '../../shared/components';
import { userMessageOf } from '../../shared/errors/AppError';
import { formatPercent } from '../../shared/formatting/numbers';
import { useToday } from '../../shared/hooks/useToday';
import { color, radius, space, type } from '../../shared/theme';
import { TaskRow } from './TaskRow';
import { daySummaryLine, PlanBar } from './TaskVisuals';

/** An earlier day's list, as it ended. Read-only: a record, not a to-do. */
export function TaskDayScreen({ date }: { date: string }) {
  const today = useToday();
  const query = useTaskDay(date);
  const data = query.data;
  return (
    <>
      <Stack.Screen options={{ title: dayHeading(date, today) }} />
      <Screen contentStyle={styles.content}>
        {query.isPending ? (
          <LoadingState />
        ) : query.isError || !data ? (
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        ) : (
          <>
            <View
              style={styles.summary}
              accessible
              accessibilityRole="summary"
              accessibilityLabel={`${daySummaryLine(data.summary)}. ${formatPercent(data.summary.fraction)} of the plan.`}
            >
              <Text style={styles.title}>{daySummaryLine(data.summary)}</Text>
              <PlanBar tasks={data.tasks} height={10} />
              <Text style={styles.caption}>{formatPercent(data.summary.fraction)} of the plan</Text>
            </View>
            <Group>
              {data.tasks.map((t) => (
                <TaskRow
                  key={t.task.id}
                  item={t}
                  onPress={t.counter ? () => router.push(`/counter/${t.counter!.id}`) : undefined}
                />
              ))}
            </Group>
          </>
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  summary: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.card,
  },
  title: { ...type.question, fontVariant: ['tabular-nums'] },
  caption: { ...type.secondary, fontVariant: ['tabular-nums'] },
});
