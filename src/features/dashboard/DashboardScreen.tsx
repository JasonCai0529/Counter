import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../shared/components/Text';
import { ScrollView } from 'react-native-gesture-handler';

import type { DashboardReadModel } from '../../data/queries/readModels';
import { dayHeading, PERIOD_THIS } from '../../domain/period/format';
import { haptics } from '../../platform/haptics/haptics';
import { useDashboard, useMemos, useTaskDay } from '../../services/queries';
import { useDb } from '../../services/DatabaseProvider';
import { refreshAfterWrites, useCounterServices } from '../../services/useCounterServices';
import {
  ErrorState,
  Group,
  IconButton,
  LoadingState,
  Row,
  SafeArea,
  Section,
  TextButton,
} from '../../shared/components';
import { amountOfTarget, entryText } from '../../shared/formatting/measure';
import { formatClock, formatLongDate } from '../../shared/formatting/time';
import { userMessageOf } from '../../shared/errors/AppError';
import { useNow } from '../../shared/hooks/useNow';
import { color, SCREEN_PADDING, space, type } from '../../shared/theme';
import { CounterTile } from './CounterTile';
import { EmptyDashboard } from './EmptyDashboard';
import { ReorderList } from './ReorderList';
import { TodaySummaryCard } from './TodaySummaryCard';
import { MemosCard } from './MemosCard';
import { TodayTasksCard } from './TodayTasksCard';

export { summarySentence } from './summary';

export function DashboardScreen() {
  const query = useDashboard();
  const tasks = useTaskDay();
  const memos = useMemos();
  const db = useDb();
  const qc = useQueryClient();
  const firstFocus = useRef(true);
  // Back from anywhere: re-read once pending writes land. Tiles must always
  // match their Counter; a few local reads cost far less than a stale tile.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void refreshAfterWrites(db, qc);
    }, [db, qc]),
  );
  const services = useCounterServices();
  const [reordering, setReordering] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const data = query.data;
  const now = useNow();

  // Snapshot the current order on the way in; save it on the way out.
  const startReorder = () => {
    if (!data || data.counters.length < 2) return;
    haptics.selection();
    setOrder(data.counters.map((c) => c.counter.id));
    setReordering(true);
  };
  const finishReorder = async () => {
    try {
      await services.reorder(order);
    } catch {
      // Order unchanged on failure; the query refetch shows the truth.
    }
    haptics.selection();
    setDragging(false);
    setReordering(false);
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={type.largeTitle} accessibilityRole="header">
          Counter
        </Text>
        <View style={styles.actions}>
          {data && data.counters.length > 1 ? (
            <TextButton
              label={reordering ? 'Done' : 'Edit order'}
              testID="reorder-toggle"
              onPress={reordering ? () => void finishReorder() : startReorder}
            />
          ) : null}
          {!reordering ? (
            <IconButton
              icon="plus"
              onPress={() => router.push('/counter/new')}
              accessibilityLabel="Create a Counter"
              testID="create-counter"
            />
          ) : null}
        </View>
      </View>
      <Text style={styles.date}>{formatLongDate(now)}</Text>
    </View>
  );

  if (query.isPending) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <LoadingState label="Loading Counters" />
      </SafeArea>
    );
  }
  if (query.isError || !data) {
    return (
      <SafeArea style={styles.screen} edges={['top']}>
        {header}
        <View style={styles.pad}>
          <ErrorState body={userMessageOf(query.error)} onRetry={() => query.refetch()} />
        </View>
      </SafeArea>
    );
  }

  const tasksCard =
    !reordering && tasks.data ? (
      <View style={styles.pad}>
        <TodayTasksCard day={tasks.data} onPress={() => router.push('/tasks')} />
      </View>
    ) : null;

  const empty = data.counters.length === 0;
  const byId = new Map(data.counters.map((c) => [c.counter.id, c]));
  const ordered = reordering
    ? order.map((id) => byId.get(id)).filter((c): c is NonNullable<typeof c> => !!c)
    : data.counters;

  return (
    <SafeArea style={styles.screen} edges={['top']}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} scrollEnabled={!dragging}>
        {header}

        {empty ? (
          <EmptyDashboard tasks={tasks.data} memos={memos.data} pastCount={data.pastCount} />
        ) : (
          <>
            {!reordering ? (
              <View style={styles.pad}>
                <TodaySummaryCard summary={data.summary} counters={data.counters} />
              </View>
            ) : (
              <Text style={styles.reorderHint}>
                Drag Counters into the order that matters to you.
              </Text>
            )}

            {tasksCard}

            {reordering ? (
              <View style={styles.pad}>
                <ReorderList
                  items={ordered.map((c) => ({
                    id: c.counter.id,
                    title: c.counter.title,
                    detail: reorderDetail(c),
                  }))}
                  onChange={setOrder}
                  onDragging={setDragging}
                  scrollRef={scrollRef}
                />
              </View>
            ) : (
              <View style={styles.grid}>
                {chunk(ordered, 2).map((pair, i) => (
                  <View key={i} style={styles.gridRow}>
                    {pair.map((c) => (
                      <CounterTile
                        key={c.counter.id}
                        item={c}
                        onPress={() => router.push(`/counter/${c.counter.id}`)}
                        onLongPress={data.counters.length > 1 ? startReorder : undefined}
                      />
                    ))}
                    {pair.length === 1 ? <View style={styles.gridSpacer} /> : null}
                  </View>
                ))}
              </View>
            )}

            {!reordering && data.recentActivity.length > 0 ? (
              <Section title="Recent activity" style={styles.pad}>
                <Group>
                  {data.recentActivity.map((a) => (
                    <Pressable
                      key={a.entryId}
                      onPress={() => router.push(`/counter/${a.counterId}`)}
                      accessibilityRole="button"
                      accessibilityLabel={`${a.title}, ${entryText(a, a.value)}, ${activityWhen(a.loggedAt, a.localDate, data.today)}`}
                      style={({ pressed }) => [
                        styles.activity,
                        pressed && { backgroundColor: color.pressed },
                      ]}
                    >
                      <Text style={styles.activityTitle} numberOfLines={1}>
                        {a.title}
                      </Text>
                      <Text style={styles.activityValue} numberOfLines={1}>
                        {entryText(a, a.value)}
                      </Text>
                      <Text
                        style={styles.activityTime}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {activityWhen(a.loggedAt, a.localDate, data.today)}
                      </Text>
                    </Pressable>
                  ))}
                </Group>
              </Section>
            ) : null}
          </>
        )}

        {!empty && !reordering && memos.data ? (
          <View style={styles.pad}>
            <MemosCard memos={memos.data} now={now} onPress={() => router.push('/memos')} />
          </View>
        ) : null}

        {!empty && !reordering ? (
          <View style={styles.pad}>
            <Group>
              <Row
                label="Past Counters"
                value={data.pastCount > 0 ? String(data.pastCount) : undefined}
                chevron
                onPress={() => router.push('/past')}
                testID="past-link"
              />
              <Row
                label="Settings"
                chevron
                onPress={() => router.push('/settings')}
                testID="settings-link"
              />
            </Group>
          </View>
        ) : null}
      </ScrollView>
    </SafeArea>
  );
}

/** "3 of 5 sessions, today": where each Counter stands, so rows are easy to tell apart. */
function reorderDetail({ counter, currentTotal }: DashboardReadModel['counters'][number]): string {
  const running = counter.timerStartedAt != null ? ', timer running' : '';
  return `${amountOfTarget(counter, currentTotal)}, ${PERIOD_THIS[counter.period].toLowerCase()}${running}`;
}

function activityWhen(loggedAt: number, localDate: string, today: string): string {
  return localDate === today ? formatClock(loggedAt) : dayHeading(localDate, today);
}

function chunk<T>(list: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  return out;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.background },
  scroll: { paddingBottom: space.x4, gap: space.xl },
  header: { paddingHorizontal: SCREEN_PADDING, paddingTop: space.xs, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  date: { ...type.secondary },
  reorderHint: { ...type.secondary, paddingHorizontal: SCREEN_PADDING, marginTop: -space.xs },
  pad: { paddingHorizontal: SCREEN_PADDING },
  grid: { paddingHorizontal: SCREEN_PADDING, gap: space.sm },
  gridRow: { flexDirection: 'row', gap: space.sm },
  gridSpacer: { flex: 1 },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  activityTitle: { ...type.bodyStrong, fontSize: 16, flex: 1.2 },
  activityValue: {
    fontSize: 15,
    fontWeight: '600',
    color: color.textPrimary,
    fontVariant: ['tabular-nums'],
    flex: 1,
  },
  // A fixed column: "9:41 PM", "10:05 PM" and "Yesterday" differ in width,
  // which shifted the title and amount columns from row to row.
  activityTime: {
    ...type.caption,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    width: 84,
    textAlign: 'right',
  },
});
