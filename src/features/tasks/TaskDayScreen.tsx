import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';

import { calendarLeaf, dayHeading } from '../../domain/period/format';
import { useTaskDay } from '../../services/queries';
import { CalendarLeaf, ErrorState, Group, LoadingState, Screen } from '../../shared/components';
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
  const leaf = calendarLeaf(date, today);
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
              <View style={styles.top}>
                <CalendarLeaf
                  band={leaf.month}
                  body={leaf.day}
                  fraction={data.summary.fraction}
                  done={data.summary.allDone}
                  size="lg"
                />
                <View style={styles.topText}>
                  <Text style={styles.weekday}>{leaf.title}</Text>
                  <Text style={styles.title}>{daySummaryLine(data.summary)}</Text>
                </View>
              </View>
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
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  topText: { flex: 1, gap: 2 },
  weekday: { ...type.secondary },
  title: { ...type.question, fontVariant: ['tabular-nums'] },
  caption: { ...type.secondary, fontVariant: ['tabular-nums'] },
});
